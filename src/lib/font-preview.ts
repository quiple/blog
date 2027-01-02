import type {Element} from 'hast'
import {previewTextPools} from './preview-texts.ts'

const fonts = {
  astr: {family: 'Astr', minWeight: 200, maxWeight: 600, opticalSize: 32, background: 'bg-primary'},
  suifite: {family: 'Suifite', minWeight: 100, maxWeight: 900, opticalSize: undefined, background: 'bg-cyan-400'},
} as const

export function getPreviewFont(font: unknown) {
  if (font === 'astr' || font === 'suifite') return fonts[font]
}

const weightNames = ['Thin', 'ExtraLight', 'Light', 'Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold', 'Black']
const astrNotes: Record<number, string> = {
  200: ' (가장 가는 굵기, Inter보다 굵음)',
  600: ' (가장 굵은 굵기, Inter보다 가늚)',
}

// Render the editable specimens with the article so they also work before hydration.
export function fontSamples(font: unknown): Element[] {
  const preview = getPreviewFont(font)
  if (!preview) throw new Error('FontSamples requires a known variable font')
  const samples: Element[] = []
  for (const size of ['big', 'mid'] as const) {
    for (let weight: number = preview.minWeight; weight <= preview.maxWeight; weight += 100) {
      const label = weightNames[weight / 100 - 1]
      const note = font === 'astr' ? (astrNotes[weight] ?? '') : ''
      samples.push(
        {
          type: 'element',
          tagName: 'p',
          properties: {className: ['font-preview-title']},
          children: [{type: 'text', value: label + note}],
        },
        {
          type: 'element',
          tagName: 'p',
          properties: {
            className: [`font-preview-${size}`],
            style: `font-weight: ${weight}`,
            contentEditable: 'plaintext-only',
            spellCheck: 'false',
            'aria-label': `${label} 미리보기 문구`,
          },
          children: [{type: 'text', value: previewTextPools[size][(weight - preview.minWeight) / 100]}],
        },
      )
    }
  }
  return samples
}
