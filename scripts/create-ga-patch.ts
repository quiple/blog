import {hash} from 'node:crypto'
import {createWriteStream, openAsBlob} from 'node:fs'
import {mkdir, mkdtemp, open, rename, rm, rmdir, stat, writeFile, type FileHandle} from 'node:fs/promises'
import {join} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {createGzip} from 'node:zlib'
import {CHECK_CHUNK_BYTES, PATCH_ROUTE, type PatchManifest, type PatchRange} from '../src/lib/ga-patch/format.ts'
import {ISO_SECTOR_BYTES, readDiscVersion, readIsoFiles, type IsoFile} from '../src/lib/ga-patch/psp-iso.ts'

const [originalPath, patchedPath, outputDirectory = 'static' + PATCH_ROUTE] = process.argv.slice(2)
if (!originalPath || !patchedPath) {
  throw new Error('사용법: node scripts/create-ga-patch.ts original.iso modded.iso [출력 디렉터리]')
}

await using originalFile = await open(originalPath)
await using patchedFile = await open(patchedPath)
const [originalSnapshot, patchedSnapshot] = await Promise.all([
  originalFile.stat({bigint: true}),
  patchedFile.stat({bigint: true}),
])
const [original, patched] = await Promise.all([openAsBlob(originalPath), openAsBlob(patchedPath)])
const [originalFiles, patchedFiles] = await Promise.all([readIsoFiles(original), readIsoFiles(patched)])
const [disc, patchedDisc] = await Promise.all([
  readDiscVersion(original, originalFiles),
  readDiscVersion(patched, patchedFiles),
])
if (
  disc.id !== 'ULJM05672' ||
  disc.version !== '1.01' ||
  disc.id !== patchedDisc.id ||
  disc.version !== patchedDisc.version
) {
  throw new Error('원본과 한국어판 모두 ULJM05672 디스크 버전 1.01이어야 합니다.')
}

const files: string[] = []
const ranges: PatchRange[] = []
const outputChecksums: string[] = []
const sourceBuffer = Buffer.allocUnsafe(CHECK_CHUNK_BYTES)
const targetBuffer = Buffer.allocUnsafe(CHECK_CHUNK_BYTES)
let additionsSize = 0
let targetOffset = 0
let targetEnd = 0

function addRange(source: number, offset: number, length: number) {
  const last = ranges.at(-1)
  if (last && last[0] === source && last[1] + last[2] === offset) last[2] += length
  else ranges.push([source, offset, length])
}

function addLiteral(bytes: Buffer) {
  addRange(-1, additionsSize, bytes.length)
  additionsSize += bytes.length
  // gzip can still be reading this chunk when the next ISO block replaces targetBuffer.
  return Buffer.from(bytes)
}

async function readExactly(file: FileHandle, offset: number, buffer: Buffer) {
  let filled = 0
  while (filled < buffer.length) {
    const {bytesRead} = await file.read(buffer, filled, buffer.length - filled, offset + filled)
    if (!bytesRead) throw new Error('ISO의 예상한 위치에서 데이터를 읽을 수 없습니다.')
    filled += bytesRead
  }
}

async function* readTarget(length: number) {
  const end = targetOffset + length
  while (targetOffset < end) {
    if (targetOffset === targetEnd) {
      const size = Math.min(CHECK_CHUNK_BYTES, patched.size - targetOffset)
      const bytes = targetBuffer.subarray(0, size)
      await readExactly(patchedFile, targetOffset, bytes)
      outputChecksums.push(hash('sha256', bytes))
      targetEnd += size
    }

    const blockOffset = targetOffset % CHECK_CHUNK_BYTES
    const take = Math.min(end, targetEnd) - targetOffset
    targetOffset += take
    yield targetBuffer.subarray(blockOffset, blockOffset + take)
  }
}

async function indexSectors(source: IsoFile) {
  const offsets = new Map<string, number>()
  const sectors: string[] = []
  const alignedSize = source.size - (source.size % ISO_SECTOR_BYTES)
  for (let start = 0; start < alignedSize; start += sourceBuffer.length) {
    const bytes = sourceBuffer.subarray(0, Math.min(sourceBuffer.length, alignedSize - start))
    await readExactly(originalFile, source.offset + start, bytes)
    for (let offset = 0; offset < bytes.length; offset += ISO_SECTOR_BYTES) {
      const digest = hash('sha256', bytes.subarray(offset, offset + ISO_SECTOR_BYTES))
      sectors.push(digest)
      if (!offsets.has(digest)) offsets.set(digest, start + offset)
    }
  }
  return {offsets, sectors}
}

async function* patchFile(source: IsoFile, targetSize: number, index: number) {
  let sourceIndex: Awaited<ReturnType<typeof indexSectors>> | undefined
  let nextCopy = -1
  let offset = 0
  for await (const bytes of readTarget(targetSize)) {
    if (!sourceIndex && offset + bytes.length <= source.size) {
      const before = sourceBuffer.subarray(0, bytes.length)
      await readExactly(originalFile, source.offset + offset, before)
      if (before.equals(bytes)) {
        addRange(index, offset, bytes.length)
        offset += bytes.length
        nextCopy = offset
        continue
      }
    }
    sourceIndex ??= await indexSectors(source)

    let literalStart = 0
    for (let at = 0; at < bytes.length; at += ISO_SECTOR_BYTES) {
      const sector = bytes.subarray(at, at + ISO_SECTOR_BYTES)
      let match: number | undefined
      if (sector.length === ISO_SECTOR_BYTES) {
        const digest = hash('sha256', sector)
        match = sourceIndex.sectors[nextCopy / ISO_SECTOR_BYTES] === digest ? nextCopy : sourceIndex.offsets.get(digest)
      } else if (nextCopy >= 0 && nextCopy + sector.length <= source.size) {
        const before = sourceBuffer.subarray(0, sector.length)
        await readExactly(originalFile, source.offset + nextCopy, before)
        if (before.equals(sector)) match = nextCopy
      }

      if (match === undefined) {
        nextCopy = -1
        continue
      }
      if (at > literalStart) yield addLiteral(bytes.subarray(literalStart, at))
      addRange(index, match, sector.length)
      nextCopy = match + sector.length
      literalStart = at + sector.length
    }
    if (literalStart < bytes.length) yield addLiteral(bytes.subarray(literalStart))
    offset += bytes.length
  }
}

async function* collectChanges() {
  for (const [path, target] of [...patchedFiles].sort(([, left], [, right]) => left.offset - right.offset)) {
    if (!target.size) continue
    if (target.offset < targetOffset) throw new Error('한국어판 ISO에 겹치는 파일 범위가 있습니다.')
    for await (const padding of readTarget(target.offset - targetOffset)) yield addLiteral(padding)
    const source = originalFiles.get(path)
    if (source) {
      const index = files.push(path) - 1
      yield* patchFile(source, target.size, index)
    } else {
      for await (const bytes of readTarget(target.size)) yield addLiteral(bytes)
    }
  }
  for await (const padding of readTarget(patched.size - targetOffset)) yield addLiteral(padding)
}

async function checkSnapshot(path: string, before: typeof originalSnapshot) {
  const after = await stat(path, {bigint: true})
  if (
    before.dev !== after.dev ||
    before.ino !== after.ino ||
    before.size !== after.size ||
    before.mtimeNs !== after.mtimeNs ||
    before.ctimeNs !== after.ctimeNs
  ) {
    throw new Error(`패치 생성 중 ISO가 변경되었습니다. 다시 실행해 주세요 (${path}).`)
  }
}

await mkdir(outputDirectory, {recursive: true})
const staging = await mkdtemp(join(outputDirectory, '.ga-patch-'))
try {
  const changes = join(staging, 'changes.bin')
  const manifestFile = join(staging, 'manifest.json')
  await pipeline(collectChanges(), createGzip({level: 6}), createWriteStream(changes))
  await Promise.all([checkSnapshot(originalPath, originalSnapshot), checkSnapshot(patchedPath, patchedSnapshot)])

  const manifest: PatchManifest = {
    format: 1,
    disc,
    files,
    ranges,
    additionsSize,
    outputSize: patched.size,
    outputChecksums,
  }
  await writeFile(manifestFile, JSON.stringify(manifest) + '\n')
  const {size} = await stat(changes)
  const publishLock = join(outputDirectory, '.ga-patch-publish')
  await mkdir(publishLock)
  try {
    await rename(changes, join(outputDirectory, 'changes.bin'))
    await rename(manifestFile, join(outputDirectory, 'manifest.json'))
  } finally {
    await rmdir(publishLock)
  }
  console.log(`패치 데이터 ${(size / 1024 ** 2).toFixed(2)} MiB · ISO ${patched.size.toLocaleString('ko-KR')}바이트`)
} finally {
  await rm(staging, {recursive: true, force: true})
}
