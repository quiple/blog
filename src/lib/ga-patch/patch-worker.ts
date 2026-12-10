import {CHECK_CHUNK_BYTES, PATCH_ROUTE, type PatchManifest} from './format.ts'
import {readDiscVersion, readIsoFiles} from './psp-iso.ts'

export type PatchMessage =
  | {type: 'progress'; message: string; percent?: number}
  | {type: 'ready'; output: Blob}
  | {type: 'error'; message: string}

const VERIFY_CONCURRENCY = 4
const VERIFY_MESSAGE = '한국어판 ISO가 올바르게 만들어졌는지 확인하고 있습니다.'

const send = (message: PatchMessage) => self.postMessage(message)

async function getAsset(name: string) {
  const response = await fetch(PATCH_ROUTE + '/' + name)
  if (!response.ok) throw new Error('패치 데이터를 불러오지 못했습니다. 잠시 후에 다시 시도해 주세요.')
  return response
}

async function verifyOutput(output: Blob, checksums: readonly string[]) {
  let checkedBytes = 0
  let lastPercent = 0
  let mismatch = false
  send({type: 'progress', message: VERIFY_MESSAGE, percent: 0})

  // Each lane holds at most one chunk while Web Crypto checks its digest.
  async function verifyLane(lane: number) {
    for (let index = lane; index < checksums.length && !mismatch; index += VERIFY_CONCURRENCY) {
      const offset = index * CHECK_CHUNK_BYTES
      const data = await output.slice(offset, offset + CHECK_CHUNK_BYTES).arrayBuffer()
      if (mismatch) return

      const hash = await crypto.subtle.digest('SHA-256', data)
      if (mismatch) return

      const checksum = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
      if (checksum !== checksums[index]) {
        mismatch = true
        return
      }

      checkedBytes += data.byteLength
      const percent = Math.floor((checkedBytes / output.size) * 100)
      if (percent - lastPercent >= 5 || percent === 100) {
        lastPercent = percent
        send({type: 'progress', message: VERIFY_MESSAGE, percent})
      }
    }
  }

  await Promise.all(Array.from({length: VERIFY_CONCURRENCY}, (_, lane) => verifyLane(lane)))
  if (mismatch) {
    throw new Error(
      '게임 ID와 버전은 맞지만 게임 파일 내용이 다릅니다. 수정되거나 손상되지 않은 원본 ISO를 선택해 주세요.',
    )
  }
}

async function patch(iso: File) {
  send({type: 'progress', message: '게임 ID와 버전을 확인하고 있습니다.'})
  const [files, manifest] = await Promise.all([
    readIsoFiles(iso),
    getAsset('manifest.json').then((response): Promise<PatchManifest> => response.json()),
  ])
  const disc = await readDiscVersion(iso, files)
  if (manifest.format !== 1) throw new Error('지원하지 않는 패치 형식입니다.')
  if (disc.id !== manifest.disc.id || disc.version !== manifest.disc.version) {
    throw new Error(
      `선택한 ISO는 ${disc.id} (디스크 버전 ${disc.version})입니다. ${manifest.disc.id} (디스크 버전 ${manifest.disc.version})를 선택해 주세요.`,
    )
  }

  send({type: 'progress', message: '한국어 패치 데이터를 불러오고 있습니다.'})
  const response = await getAsset('changes.bin')
  if (!response.body) throw new Error('한국어 패치 데이터를 읽을 수 없습니다.')
  const additions = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).blob()
  if (additions.size !== manifest.additionsSize) throw new Error('패치 데이터 크기가 맞지 않습니다.')

  const parts = manifest.ranges.map(([source, offset, length]) => {
    const end = offset + length
    if (source === -1 && end <= additions.size) return additions.slice(offset, end)

    const name = manifest.files[source]
    const file = files.get(name)
    if (!file || end > file.size) {
      throw new Error(`ISO에서 필요한 게임 파일을 읽을 수 없습니다. (${name})`)
    }
    return iso.slice(file.offset + offset, file.offset + end)
  })
  const output = new Blob(parts, {type: 'application/octet-stream'})
  if (
    output.size !== manifest.outputSize ||
    manifest.outputChecksums.length !== Math.ceil(output.size / CHECK_CHUNK_BYTES)
  ) {
    throw new Error('한국어판 ISO 크기가 맞지 않습니다.')
  }

  await verifyOutput(output, manifest.outputChecksums)
  send({type: 'ready', output})
}

self.onmessage = ({data}: MessageEvent<File>) => {
  patch(data).catch((error: unknown) => {
    send({
      type: 'error',
      message: error instanceof Error ? error.message : '한국어 패치를 적용하는 동안 오류가 발생했습니다.',
    })
  })
}
