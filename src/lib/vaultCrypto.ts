/**
 * Local vault encryption.
 *
 * The recovery phrase is never written to storage in plaintext. It is sealed
 * with AES-256-GCM under a key derived from the user's password with
 * PBKDF2-HMAC-SHA256. Everything happens in this browser via WebCrypto.
 */

export const DEFAULT_KDF_ITERATIONS = 600_000
export const MIN_KDF_ITERATIONS = 100_000
export const MAX_KDF_ITERATIONS = 5_000_000
export const MIN_PASSWORD_LENGTH = 10
export const MAX_PASSWORD_LENGTH = 200

const AAD = new TextEncoder().encode('chaindesk:vault:v1')
const SALT_BYTES = 16
const IV_BYTES = 12

export interface VaultRecord {
  version: 1
  createdAt: number
  kdf: 'PBKDF2-SHA256'
  iterations: number
  salt: string
  iv: string
  ciphertext: string
}

export interface EncryptedPayload {
  salt: Uint8Array
  iv: Uint8Array
  ciphertext: Uint8Array
  iterations: number
}

function assertSubtleCrypto(): SubtleCrypto {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error(
      'This browser does not expose WebCrypto. Open ChainDesk over HTTPS or localhost in a current browser.',
    )
  }
  return globalThis.crypto.subtle
}

export function normalizePassword(password: string): string {
  // Unicode normalisation keeps the same typed password consistent across
  // devices and keyboard layouts without trimming meaningful characters.
  return password.normalize('NFKC')
}

export function validateNewPassword(password: string): string | null {
  const normalized = normalizePassword(password)
  if (normalized.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  }
  if (normalized.length > MAX_PASSWORD_LENGTH) {
    return `Keep the password under ${MAX_PASSWORD_LENGTH} characters.`
  }
  if (!/\S/.test(normalized)) return 'The password cannot be only spaces.'
  return null
}

export function passwordStrength(password: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  const value = normalizePassword(password)
  if (!value) return { score: 0, label: 'Empty' }
  let score = 0
  if (value.length >= 10) score += 1
  if (value.length >= 14) score += 1
  if (value.length >= 20) score += 1
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) =>
    pattern.test(value),
  ).length
  if (classes >= 3) score += 1
  const clamped = Math.min(4, score) as 0 | 1 | 2 | 3 | 4
  const labels = ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'] as const
  return { score: clamped, label: labels[clamped] }
}

function randomBytes(length: number): Uint8Array {
  if (typeof globalThis.crypto?.getRandomValues !== 'function') {
    throw new Error('Secure random numbers are unavailable in this browser.')
  }
  const bytes = new Uint8Array(length)
  globalThis.crypto.getRandomValues(bytes)
  return bytes
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const subtle = assertSubtleCrypto()
  const material = await subtle.importKey(
    'raw',
    new TextEncoder().encode(normalizePassword(password)),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptVault(
  plaintext: string,
  password: string,
  iterations = DEFAULT_KDF_ITERATIONS,
): Promise<EncryptedPayload> {
  if (iterations < MIN_KDF_ITERATIONS || iterations > MAX_KDF_ITERATIONS) {
    throw new Error('Unsupported key-derivation settings.')
  }
  const salt = randomBytes(SALT_BYTES)
  const iv = randomBytes(IV_BYTES)
  const key = await deriveAesKey(password, salt, iterations)
  const ciphertext = await assertSubtleCrypto().encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: AAD },
    key,
    new TextEncoder().encode(plaintext),
  )
  return { salt, iv, ciphertext: new Uint8Array(ciphertext), iterations }
}

export async function decryptVault(
  payload: EncryptedPayload,
  password: string,
): Promise<string> {
  if (
    payload.iterations < MIN_KDF_ITERATIONS ||
    payload.iterations > MAX_KDF_ITERATIONS
  ) {
    throw new Error('This backup uses unsupported key-derivation settings.')
  }
  const key = await deriveAesKey(password, payload.salt, payload.iterations)
  try {
    const plaintext = await assertSubtleCrypto().decrypt(
      {
        name: 'AES-GCM',
        iv: payload.iv as BufferSource,
        additionalData: AAD,
      },
      key,
      payload.ciphertext as BufferSource,
    )
    return new TextDecoder().decode(plaintext)
  } catch {
    throw new Error('That password is not correct.')
  }
}

export async function createVaultRecord(
  recoveryPhrase: string,
  password: string,
  iterations = DEFAULT_KDF_ITERATIONS,
  now = Date.now(),
): Promise<VaultRecord> {
  const payload = await encryptVault(
    JSON.stringify({ recoveryPhrase, createdAt: now }),
    password,
    iterations,
  )
  return {
    version: 1,
    createdAt: now,
    kdf: 'PBKDF2-SHA256',
    iterations: payload.iterations,
    salt: bytesToBase64(payload.salt),
    iv: bytesToBase64(payload.iv),
    ciphertext: bytesToBase64(payload.ciphertext),
  }
}

export function payloadFromRecord(record: VaultRecord): EncryptedPayload {
  return {
    salt: base64ToBytes(record.salt),
    iv: base64ToBytes(record.iv),
    ciphertext: base64ToBytes(record.ciphertext),
    iterations: record.iterations,
  }
}

export async function decryptVaultRecord(
  record: VaultRecord,
  password: string,
): Promise<{ recoveryPhrase: string; createdAt: number }> {
  const plaintext = await decryptVault(payloadFromRecord(record), password)
  let parsed: unknown
  try {
    parsed = JSON.parse(plaintext)
  } catch {
    throw new Error('The vault contents are not valid.')
  }
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('The vault contents are not valid.')
  }
  const candidate = parsed as { recoveryPhrase?: unknown; createdAt?: unknown }
  if (typeof candidate.recoveryPhrase !== 'string') {
    throw new Error('The vault contents are not valid.')
  }
  return {
    recoveryPhrase: candidate.recoveryPhrase,
    createdAt: typeof candidate.createdAt === 'number' ? candidate.createdAt : record.createdAt,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function validBase64(value: unknown, expectedLength?: number): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 200_000) return false
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return false
  try {
    const bytes = base64ToBytes(value)
    if (expectedLength !== undefined && bytes.length !== expectedLength) return false
    return true
  } catch {
    return false
  }
}

export function parseVaultRecord(value: unknown): VaultRecord | null {
  if (!isRecord(value)) return null
  if (value.version !== 1) return null
  if (value.kdf !== 'PBKDF2-SHA256') return null
  const iterations = value.iterations
  if (
    typeof iterations !== 'number' ||
    !Number.isInteger(iterations) ||
    iterations < MIN_KDF_ITERATIONS ||
    iterations > MAX_KDF_ITERATIONS
  ) {
    return null
  }
  if (!validBase64(value.salt, SALT_BYTES)) return null
  if (!validBase64(value.iv, IV_BYTES)) return null
  if (!validBase64(value.ciphertext)) return null
  const createdAt = typeof value.createdAt === 'number' ? value.createdAt : 0
  return {
    version: 1,
    createdAt,
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: value.salt,
    iv: value.iv,
    ciphertext: value.ciphertext,
  }
}

export function isVaultRecord(value: unknown): value is VaultRecord {
  return parseVaultRecord(value) !== null
}
