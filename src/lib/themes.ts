export type ThemeId = 'neon' | 'arctic' | 'terminal' | 'candy' | 'christmas'

export interface ThemeInfo {
  id: ThemeId
  name: string
  description: string
  /** Two swatch colours used by the picker preview. */
  swatch: [string, string]
}

export const THEMES: ThemeInfo[] = [
  {
    id: 'neon',
    name: 'Graphite',
    description: 'Warm charcoal with a quiet sage accent.',
    swatch: ['#b6cba3', '#d2b78a'],
  },
  {
    id: 'arctic',
    name: 'Paper',
    description: 'Bone white, ink text and forest green.',
    swatch: ['#355e4b', '#8b6b3d'],
  },
  {
    id: 'terminal',
    name: 'Terminal',
    description: 'Phosphor green on near-black, monospaced.',
    swatch: ['#9ecb8d', '#c9b47a'],
  },
  {
    id: 'candy',
    name: 'Orchid',
    description: 'Dusty rose on deep plum.',
    swatch: ['#d8a2b8', '#a9bfa0'],
  },
  {
    id: 'christmas',
    name: 'Pine',
    description: 'Deep evergreen with a brass accent.',
    swatch: ['#c6a76f', '#93ad91'],
  },
]

const THEME_IDS = new Set<string>(THEMES.map((theme) => theme.id))

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEME_IDS.has(value)
}

/** Graphite is the default first-run theme. */
export function getDefaultTheme(_date = new Date()): ThemeId {
  return 'neon'
}
