import * as v from 'valibot'
import {parse} from 'yaml'
import {smartText} from './typography.server.ts'
import {mapYamlFields} from './yaml-fields.ts'

const schema = v.strictObject({
  name: v.string(),
  lang: v.optional(v.string()),
  translation: v.optional(v.string()),
})

export type Artist = v.InferOutput<typeof schema> & {slug: string}

export function parseArtistYaml(source: string, slug: string): Artist {
  const artist = v.parse(schema, mapYamlFields(parse(source), 'read'))
  return {
    ...artist,
    name: smartText(artist.name),
    translation: artist.translation === undefined ? undefined : smartText(artist.translation),
    slug,
  }
}
