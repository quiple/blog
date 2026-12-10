import type {DiscVersion} from './psp-iso.ts'

export const CHECK_CHUNK_BYTES = 8 * 1024 * 1024
export const PATCH_ROUTE = '/patches/ga-slapstick-wonderland/v1'

// Each range is [source index, byte offset within the source file, byte length].
// Source -1 reads from the decompressed patch data.
export type PatchRange = [source: number, offset: number, length: number]

export type PatchManifest = {
  format: 1
  disc: DiscVersion
  files: string[]
  ranges: PatchRange[]
  additionsSize: number
  outputSize: number
  outputChecksums: string[]
}
