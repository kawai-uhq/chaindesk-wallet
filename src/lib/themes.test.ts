import { describe, expect, it } from 'vitest'
import { THEMES, getDefaultTheme, isThemeId } from './themes'

describe('themes', () => {
  it('ships five unique themes', () => {
    expect(THEMES).toHaveLength(5)
    expect(new Set(THEMES.map((theme) => theme.id)).size).toBe(5)
  })

  it('recognizes valid ids only', () => {
    for (const theme of THEMES) expect(isThemeId(theme.id)).toBe(true)
    expect(isThemeId('neon-noir')).toBe(false)
    expect(isThemeId(null)).toBe(false)
  })

  it('defaults to Christmas through December 26', () => {
    expect(getDefaultTheme(new Date(2026, 11, 1))).toBe('christmas')
    expect(getDefaultTheme(new Date(2026, 11, 26, 23, 59))).toBe('christmas')
  })

  it('defaults to Neon Noir on December 27 and the rest of the year', () => {
    expect(getDefaultTheme(new Date(2026, 11, 27))).toBe('neon')
    expect(getDefaultTheme(new Date(2026, 6, 4))).toBe('neon')
    expect(getDefaultTheme(new Date(2027, 0, 1))).toBe('neon')
  })
})
