import {createHash} from 'node:crypto'
import {openAsBlob} from 'node:fs'
import {mkdir, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {CHECK_CHUNK_BYTES, PATCH_ROUTE, type PatchManifest, type PatchRange} from '../src/lib/ga-patch/format.ts'
import {ISO_SECTOR_BYTES, readDiscVersion, readIsoFiles, type IsoFile} from '../src/lib/ga-patch/psp-iso.ts'

const [originalPath, patchedPath, outputDirectory = 'static' + PATCH_ROUTE] = process.argv.slice(2)
if (!originalPath || !patchedPath) {
  throw new Error('사용법: node scripts/create-ga-patch.ts original.iso modded.iso [출력 디렉터리]')
}

const [original, patched] = await Promise.all([openAsBlob(originalPath), openAsBlob(patchedPath)])
const [originalFiles, patchedFiles] = await Promise.all([readIsoFiles(original), readIsoFiles(patched)])
const disc = await readDiscVersion(original, originalFiles)
const patchedDisc = await readDiscVersion(patched, patchedFiles)
if (
  disc.id !== 'ULJM05672' ||
  disc.version !== '1.01' ||
  disc.id !== patchedDisc.id ||
  disc.version !== patchedDisc.version
) {
  throw new Error('원본과 한글판 모두 ULJM05672 디스크 버전 1.01이어야 합니다.')
}

const files: string[] = []
const ranges: PatchRange[] = []
const additions: Buffer[] = []
let additionsSize = 0

function addRange(source: number, offset: number, length: number) {
  if (!length) return
  const last = ranges.at(-1)
  if (last && last[0] === source && last[1] + last[2] === offset) last[2] += length
  else ranges.push([source, offset, length])
}

function addBytes(bytes: Buffer) {
  if (!bytes.length) return
  addRange(-1, additionsSize, bytes.length)
  additions.push(bytes)
  additionsSize += bytes.length
}

function read(iso: Blob, offset: number, length: number) {
  return iso
    .slice(offset, offset + length)
    .arrayBuffer()
    .then((bytes) => Buffer.from(bytes))
}

async function sameContents(source: IsoFile, target: IsoFile) {
  if (source.size !== target.size) return false
  for (let offset = 0; offset < source.size; offset += CHECK_CHUNK_BYTES) {
    const length = Math.min(CHECK_CHUNK_BYTES, source.size - offset)
    const [before, after] = await Promise.all([
      read(original, source.offset + offset, length),
      read(patched, target.offset + offset, length),
    ])
    if (!before.equals(after)) return false
  }
  return true
}

const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

async function addChangedFile(source: IsoFile, target: IsoFile, index: number) {
  const [before, after] = await Promise.all([
    read(original, source.offset, source.size),
    read(patched, target.offset, target.size),
  ])
  const offsets = new Map<string, number>()
  for (let offset = 0; offset + ISO_SECTOR_BYTES <= before.length; offset += ISO_SECTOR_BYTES) {
    const key = digest(before.subarray(offset, offset + ISO_SECTOR_BYTES))
    if (!offsets.has(key)) offsets.set(key, offset)
  }
  let nextCopy = -1
  for (let offset = 0; offset < after.length; offset += ISO_SECTOR_BYTES) {
    const bytes = after.subarray(offset, offset + ISO_SECTOR_BYTES)
    const contiguous = nextCopy >= 0 && bytes.equals(before.subarray(nextCopy, nextCopy + bytes.length))
    const match = contiguous ? nextCopy : offsets.get(digest(bytes))
    if (match !== undefined && bytes.equals(before.subarray(match, match + bytes.length))) {
      addRange(index, match, bytes.length)
      nextCopy = match + bytes.length
    } else {
      addBytes(bytes)
      nextCopy = -1
    }
  }
}

let cursor = 0
for (const [path, target] of [...patchedFiles].sort(([, left], [, right]) => left.offset - right.offset)) {
  if (!target.size) continue
  if (target.offset < cursor) throw new Error('한글판 ISO에 겹치는 파일 범위가 있습니다.')
  addBytes(await read(patched, cursor, target.offset - cursor))
  const source = originalFiles.get(path)
  if (source) {
    const index = files.push(path) - 1
    if (await sameContents(source, target)) addRange(index, 0, target.size)
    else await addChangedFile(source, target, index)
  } else {
    addBytes(await read(patched, target.offset, target.size))
  }
  cursor = target.offset + target.size
}
addBytes(await read(patched, cursor, patched.size - cursor))

const outputChecksums = []
for (let offset = 0; offset < patched.size; offset += CHECK_CHUNK_BYTES) {
  outputChecksums.push(digest(await read(patched, offset, CHECK_CHUNK_BYTES)))
}
const manifest: PatchManifest = {
  format: 1,
  disc,
  files,
  ranges,
  additionsSize,
  outputSize: patched.size,
  outputChecksums,
}
const compressed = gzipSync(Buffer.concat(additions, additionsSize), {level: 9})
await mkdir(outputDirectory, {recursive: true})
await Promise.all([
  writeFile(join(outputDirectory, 'manifest.json'), JSON.stringify(manifest) + '\n'),
  writeFile(join(outputDirectory, 'changes.bin'), compressed),
])
console.log(
  `패치 데이터 ${(compressed.length / 1024 ** 2).toFixed(2)} MiB · ISO ${patched.size.toLocaleString('ko-KR')}바이트`,
)
