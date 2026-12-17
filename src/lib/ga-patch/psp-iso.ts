export const ISO_SECTOR_BYTES = 2048
const decoder = new TextDecoder()
const PARAM_SFO = 'PSP_GAME/PARAM.SFO'

export type IsoFile = {offset: number; size: number}
export type DiscVersion = {id: string; version: string}

export async function readIsoFiles(iso: Blob) {
  const files = new Map<string, IsoFile>()
  const directories = new Set<number>()
  let directoryBudget = 4 * 1024 * 1024

  function record(data: Uint8Array, at: number): IsoFile & {flags: number} {
    const length = data[at]
    if (length < 34 || at + length > data.length || data[at + 32] > length - 33) {
      throw new Error('ISO 디렉터리 정보가 손상되어 있습니다.')
    }
    const view = new DataView(data.buffer, data.byteOffset + at, length)
    const offset = (view.getUint32(2, true) + data[at + 1]) * ISO_SECTOR_BYTES
    const size = view.getUint32(10, true)
    const flags = data[at + 25]
    if (offset + size > iso.size || flags & 0x80 || data[at + 26] || data[at + 27]) {
      throw new Error('ISO에 읽을 수 없는 파일 배치가 있습니다.')
    }
    return {offset, size, flags}
  }

  async function readDirectory(directory: IsoFile, prefix: string, depth: number) {
    directoryBudget -= directory.size
    if (directories.has(directory.offset) || directoryBudget < 0 || depth > 12) {
      throw new Error('ISO 디렉터리 구조를 읽을 수 없습니다.')
    }
    directories.add(directory.offset)
    const data = new Uint8Array(await iso.slice(directory.offset, directory.offset + directory.size).arrayBuffer())
    for (let at = 0; at < data.length;) {
      const length = data[at]
      if (!length) {
        at += ISO_SECTOR_BYTES - (at % ISO_SECTOR_BYTES)
        continue
      }
      const entry = record(data, at)
      const nameLength = data[at + 32]
      const name = data.subarray(at + 33, at + 33 + nameLength)
      at += length
      if (name.length === 1 && name[0] <= 1) continue

      const path = prefix + decoder.decode(name).replace(/;\d+$/, '').toUpperCase()
      if (entry.flags & 2) {
        await readDirectory(entry, path + '/', depth + 1)
      } else {
        if (files.has(path)) throw new Error('ISO에 이름이 같은 파일이 있습니다.')
        files.set(path, {offset: entry.offset, size: entry.size})
      }
    }
  }

  for (let sector = 16; sector < 80; sector += 1) {
    const start = sector * ISO_SECTOR_BYTES
    const data = new Uint8Array(await iso.slice(start, start + ISO_SECTOR_BYTES).arrayBuffer())
    if (data.length !== ISO_SECTOR_BYTES || decoder.decode(data.subarray(1, 6)) !== 'CD001' || data[6] !== 1) break
    if (data[0] === 255) break
    if (data[0] !== 1) continue
    if (new DataView(data.buffer).getUint16(128, true) !== ISO_SECTOR_BYTES) break
    await readDirectory(record(data, 156), '', 0)
    return files
  }
  throw new Error('PSP ISO를 읽을 수 없습니다. 원본 .iso 파일을 선택해 주세요.')
}

export async function readDiscVersion(iso: Blob, files: ReadonlyMap<string, IsoFile>): Promise<DiscVersion> {
  const entry = files.get(PARAM_SFO)
  if (!entry || entry.size < 20 || entry.size > 64 * 1024) {
    throw new Error('ISO에서 PSP 게임 정보를 찾을 수 없습니다.')
  }

  const data = new Uint8Array(await iso.slice(entry.offset, entry.offset + entry.size).arrayBuffer())
  const view = new DataView(data.buffer)
  const keyTable = view.getUint32(8, true)
  const valueTable = view.getUint32(12, true)
  const fields = view.getUint32(16, true)
  if (
    view.getUint32(0, true) !== 0x46535000 ||
    20 + fields * 16 > keyTable ||
    keyTable > valueTable ||
    valueTable > data.length
  ) {
    throw new Error('ISO의 PARAM.SFO가 손상되어 있습니다.')
  }

  const readString = (from: number, to: number) => {
    const end = data.indexOf(0, from)
    return decoder.decode(data.subarray(from, end >= from && end < to ? end : to))
  }
  let id = ''
  let version = ''
  for (let index = 0; index < fields; index += 1) {
    const offset = 20 + index * 16
    const keyStart = keyTable + view.getUint16(offset, true)
    if (keyStart >= valueTable) continue
    const key = readString(keyStart, valueTable)
    if (key !== 'DISC_ID' && key !== 'DISC_VERSION') continue

    const valueStart = valueTable + view.getUint32(offset + 12, true)
    const end = valueStart + view.getUint32(offset + 4, true)
    if (end > data.length) continue
    const value = readString(valueStart, end)
    if (key === 'DISC_ID') id = value
    else version = value
  }
  if (!id || !version) throw new Error('ISO에서 게임 ID와 디스크 버전을 읽을 수 없습니다.')
  return {id, version}
}
