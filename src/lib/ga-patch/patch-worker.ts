import {CHECK_CHUNK_BYTES, PATCH_ROUTE, type PatchManifest} from './format.ts'
import {readDiscVersion, readIsoFiles} from './psp-iso.ts'

export type PatchMessage =
  | {type: 'progress'; message: string; percent?: number}
  | {type: 'ready'; output: Blob}
  | {type: 'error'; message: string}

const send = (message: PatchMessage) => self.postMessage(message)

async function getAsset(name: string) {
  const response = await fetch(PATCH_ROUTE + '/' + name)
  if (!response.ok) throw new Error('패치 데이터를 받아오지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  return response
}

async function patch(iso: File) {
  send({type: 'progress', message: '게임 ID와 버전을 확인하고 있어요.'})
  const files = await readIsoFiles(iso)
  const disc = await readDiscVersion(iso, files)
  const manifest: PatchManifest = await (await getAsset('manifest.json')).json()
  if (manifest.format !== 1) throw new Error('지원하지 않는 패치 형식이에요.')
  if (disc.id !== manifest.disc.id || disc.version !== manifest.disc.version) {
    throw new Error(
      `선택한 ISO는 ${disc.id} (디스크 버전 ${disc.version})예요. ${manifest.disc.id} (디스크 버전 ${manifest.disc.version})를 선택해 주세요.`,
    )
  }

  send({type: 'progress', message: '한글 패치 데이터를 받아오고 있어요.'})
  const response = await getAsset('changes.bin')
  if (!response.body) throw new Error('한글 패치 데이터를 읽을 수 없어요.')
  const additions = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).blob()
  if (additions.size !== manifest.additionsSize) throw new Error('패치 데이터 크기가 맞지 않아요.')

  const parts = manifest.ranges.map(([source, offset, length]) => {
    const end = offset + length
    if (source === -1 && end <= additions.size) return additions.slice(offset, end)

    const name = manifest.files[source]
    const file = files.get(name)
    if (!file || end > file.size) {
      throw new Error(`ISO에서 필요한 게임 파일을 읽을 수 없어요 (${name}).`)
    }
    return iso.slice(file.offset + offset, file.offset + end)
  })
  const output = new Blob(parts, {type: 'application/octet-stream'})
  if (
    output.size !== manifest.outputSize ||
    manifest.outputChecksums.length !== Math.ceil(output.size / CHECK_CHUNK_BYTES)
  ) {
    throw new Error('한글판 ISO 크기가 맞지 않아요.')
  }

  const message = '한글판 ISO가 올바르게 만들어졌는지 확인하고 있어요.'
  send({type: 'progress', message, percent: 0})
  for (let index = 0; index < manifest.outputChecksums.length; index += 1) {
    const offset = index * CHECK_CHUNK_BYTES
    const data = await output.slice(offset, offset + CHECK_CHUNK_BYTES).arrayBuffer()
    const hash = await crypto.subtle.digest('SHA-256', data)
    const checksum = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
    if (checksum !== manifest.outputChecksums[index]) {
      throw new Error(
        '게임 ID와 버전은 맞지만 게임 파일 내용이 달라요. 수정되거나 손상되지 않은 원본 ISO를 선택해 주세요.',
      )
    }
    const percent = Math.floor(((offset + data.byteLength) / output.size) * 100)
    send({type: 'progress', message, percent})
  }
  send({type: 'ready', output})
}

self.onmessage = ({data}: MessageEvent<File>) => {
  patch(data).catch((error: unknown) => {
    send({
      type: 'error',
      message: error instanceof Error ? error.message : '한글 패치를 적용하는 중 오류가 발생했어요.',
    })
  })
}
