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
    name: 'Neon Noir',
    description: 'Deep space blue with teal and violet glow.',
    swatch: ['#5eead4', '#a78bfa'],
  },
  {
    id: 'arctic',
    name: 'Arctic Light',
    description: 'Crisp daylight, ink text, cool blue accents.',
    swatch: ['#0ea5e9', '#6366f1'],
  },
  {
    id: 'terminal',
    name: 'Retro Terminal',
    description: 'Phosphor green on black, monospace everything.',
    swatch: ['#4ade80', '#22c55e'],
  },
  {
    id: 'candy',
    name: 'Candy Pop',
    description: 'Playful pink, mint, and a little chaos.',
    swatch: ['#f472b6', '#34d399'],
  },
  {
    id: 'christmas',
    name: 'Christmas',
    description: 'Pine green, warm gold, and gentle snowfall.',
    swatch: ['#f6c453', '#ef4444'],
  },
]

const THEME_IDS = new Set<string>(THEMES.map((theme) => theme.id))

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEME_IDS.has(value)
}

/** Christmas is the default through Dec 26; Neon Noir otherwise. */
export function getDefaultTheme(date = new Date()): ThemeId {
  return date.getMonth() === 11 && date.getDate() <= 26 ? 'christmas' : 'neon'
}
