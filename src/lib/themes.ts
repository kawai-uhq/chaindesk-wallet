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
    name: 'Daylight',
    description: 'Clean white with indigo.',
    swatch: ['#3b47d6', '#0fb5a6'],
  },
  {
    id: 'arctic',
    name: 'Cloud',
    description: 'Cool white with a clear blue accent.',
    swatch: ['#2f7cf6', '#8bd0ff'],
  },
  {
    id: 'terminal',
    name: 'Midnight',
    description: 'Deep navy with periwinkle.',
    swatch: ['#8f9bff', '#3fd6c4'],
  },
  {
    id: 'candy',
    name: 'Orchid',
    description: 'Soft lavender with a plum accent.',
    swatch: ['#b267d8', '#f3a9ca'],
  },
  {
    id: 'christmas',
    name: 'Forest',
    description: 'Evergreen with warm brass.',
    swatch: ['#d9b25c', '#9fd47d'],
  },
]

const THEME_IDS = new Set<string>(THEMES.map((theme) => theme.id))

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEME_IDS.has(value)
}

/** Linen is the default first-run theme. */
export function getDefaultTheme(_date = new Date()): ThemeId {
  return 'neon'
}
