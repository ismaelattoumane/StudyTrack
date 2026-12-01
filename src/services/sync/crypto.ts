/**
 * Chiffrement des données avant envoi au serveur de synchronisation.
 * À partir de la phrase secrète (PBKDF2, 64 octets) on dérive :
 *  - un jeton d'identification (32 premiers octets, en hexadécimal) envoyé au serveur ;
 *  - une clé AES-GCM (32 derniers octets) qui ne quitte jamais le navigateur.
 * Le serveur ne voit donc que du texte chiffré.
 */

export const MIN_PASSPHRASE_LENGTH = 12
const ITERATIONS = 310_000
const SALT = 'studytrack-sync-v1'

export interface SyncKeys {
  token: string
  key: CryptoKey
}

export interface EncryptedPayload {
  iv: string
  data: string
}

function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const bin = atob(text)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Message d'erreur si la phrase secrète est trop faible, null sinon. */
export function checkPassphrase(passphrase: string): string | null {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) return `La phrase secrète doit faire au moins ${MIN_PASSPHRASE_LENGTH} caractères`
  if (new Set(passphrase).size < 5) return 'La phrase secrète est trop répétitive'
  return null
}

const cache = new Map<string, Promise<SyncKeys>>()

export function deriveKeys(passphrase: string): Promise<SyncKeys> {
  const hit = cache.get(passphrase)
  if (hit) return hit
  const p = (async () => {
    const enc = new TextEncoder()
    const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveBits'])
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(SALT), iterations: ITERATIONS }, base, 512))
    const key = await crypto.subtle.importKey('raw', bits.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt'])
    return { token: toHex(bits.slice(0, 32)), key }
  })()
  p.catch(() => cache.delete(passphrase))
  cache.set(passphrase, p)
  return p
}

export async function encryptText(text: string, key: CryptoKey): Promise<EncryptedPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)))
  return { iv: toBase64(iv), data: toBase64(data) }
}

/** Lève une Error lisible si la phrase secrète est mauvaise ou les données corrompues. */
export async function decryptText(payload: EncryptedPayload, key: CryptoKey): Promise<string> {
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(payload.iv) }, key, fromBase64(payload.data))
    return new TextDecoder().decode(plain)
  } catch {
    throw new Error('Impossible de déchiffrer les données : phrase secrète différente de celle utilisée sur l’autre appareil, ou données corrompues')
  }
}
