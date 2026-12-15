import plugin from 'tailwindcss/plugin'

const cornersByUtility = {
  rounded: ['top-left', 'top-right', 'bottom-right', 'bottom-left'],
  'rounded-s': ['start-start', 'end-start'],
  'rounded-e': ['start-end', 'end-end'],
  'rounded-t': ['top-left', 'top-right'],
  'rounded-r': ['top-right', 'bottom-right'],
  'rounded-b': ['bottom-right', 'bottom-left'],
  'rounded-l': ['top-left', 'bottom-left'],
  'rounded-ss': ['start-start'],
  'rounded-se': ['start-end'],
  'rounded-ee': ['end-end'],
  'rounded-es': ['end-start'],
  'rounded-tl': ['top-left'],
  'rounded-tr': ['top-right'],
  'rounded-br': ['bottom-right'],
  'rounded-bl': ['bottom-left'],
}

export default plugin(({matchUtilities, theme}) => {
  matchUtilities(
    Object.fromEntries(
      Object.entries(cornersByUtility).map(([utility, corners]) => [
        utility,
        (value: string) => {
          const shape = value === 'inherit' ? 'inherit' : 'superellipse(1.2)'
          return Object.fromEntries(corners.map((corner) => [`corner-${corner}-shape`, shape]))
        },
      ]),
    ),
    {
      values: theme('borderRadius', {}),
    },
  )
})
