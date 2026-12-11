import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/english.js'

export type MnemonicStrength = 128 | 256

export function generateRecoveryPhrase(strength: MnemonicStrength = 128): string {
  return generateMnemonic(wordlist, strength)
}

export function normalizeRecoveryPhrase(phrase: string): string {
  return phrase.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function isValidRecoveryPhrase(phrase: string): boolean {
  const normalized = normalizeRecoveryPhrase(phrase)
  if (!normalized) return false
  const words = normalized.split(' ')
  if (words.length !== 12 && words.length !== 15 && words.length !== 18 && words.length !== 21 && words.length !== 24) {
    return false
  }
  return validateMnemonic(normalized, wordlist)
}

export function recoveryPhraseWords(phrase: string): string[] {
  return normalizeRecoveryPhrase(phrase).split(' ').filter(Boolean)
}

export function mnemonicSeed(phrase: string): Uint8Array {
  return mnemonicToSeedSync(normalizeRecoveryPhrase(phrase), '')
}

export interface VerificationQuestion {
  index: number
  word: string
}

/**
 * Deterministic word checks keep the onboarding verification offline and
 * testable. Three positions spread across the phrase are enough to catch a
 * careless backup without making the flow hostile.
 */
export function verificationQuestions(phrase: string): VerificationQuestion[] {
  const words = recoveryPhraseWords(phrase)
  if (words.length < 3) return []
  const indexes =
    words.length >= 12
      ? [2, Math.floor(words.length / 2), words.length - 2]
      : [0, 1, 2]
  return [...new Set(indexes)]
    .sort((a, b) => a - b)
    .map((index) => ({ index, word: words[index] }))
}
