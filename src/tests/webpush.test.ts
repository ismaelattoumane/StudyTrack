// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { b64urlDecode, b64urlEncode, encryptPayload, vapidAuthorization } from '../../sync-worker/webpush.js'

const subtle = globalThis.crypto.subtle
const bytes = (u: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(u)
const text = (u: Uint8Array) => new TextDecoder().decode(u)
const enc = new TextEncoder()

/** Récepteur indépendant (comme le navigateur) : déchiffre selon la RFC 8291. */
async function hkdf(secret: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array<ArrayBuffer>> {
  const key = await subtle.importKey('raw', bytes(secret), 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: bytes(salt), info: bytes(info) }, key, length * 8))
}

async function decrypt(body: Uint8Array, uaPrivateJwk: JsonWebKey, uaPublic: Uint8Array, auth: Uint8Array): Promise<string> {
  const salt = body.slice(0, 16)
  const idlen = body[20] as number
  const asPublic = body.slice(21, 21 + idlen)
  const cipher = body.slice(21 + idlen)
  const priv = await subtle.importKey('jwk', uaPrivateJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
  const asKey = await subtle.importKey('raw', bytes(asPublic), { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const shared = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: asKey }, priv, 256))
  const info = new Uint8Array([...enc.encode('WebPush: info\0'), ...uaPublic, ...asPublic])
  const ikm = await hkdf(shared, auth, info, 32)
  const cek = await hkdf(ikm, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(ikm, salt, enc.encode('Content-Encoding: nonce\0'), 12)
  const key = await subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt'])
  const plain = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, bytes(cipher)))
  return text(plain.slice(0, plain.lastIndexOf(2)))
}

describe('web push', () => {
  it('chiffre un message que le navigateur peut relire', async () => {
    const ua = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
    const uaPublic = new Uint8Array(await subtle.exportKey('raw', ua.publicKey))
    const auth = globalThis.crypto.getRandomValues(new Uint8Array(16))
    const sub = { keys: { p256dh: b64urlEncode(uaPublic), auth: b64urlEncode(auth) } }
    const message = JSON.stringify({ title: '📌 DS demain', body: 'Maths — révise les suites é à ç' })
    const body = await encryptPayload(sub, message)
    const out = await decrypt(body, await subtle.exportKey('jwk', ua.privateKey), uaPublic, auth)
    expect(out).toBe(message)
  })

  it('base64url fait l’aller-retour', () => {
    const bytes = new Uint8Array([0, 250, 251, 252, 253, 254, 255, 62, 63])
    expect(Array.from(b64urlDecode(b64urlEncode(bytes))).join(',')).toBe(Array.from(bytes).join(','))
  })

  it('signe un jeton VAPID vérifiable avec la clé publique', async () => {
    const kp = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
    const pub = new Uint8Array(await subtle.exportKey('raw', kp.publicKey))
    const jwk = await subtle.exportKey('jwk', kp.privateKey)
    const env = { VAPID_PUBLIC: b64urlEncode(pub), VAPID_PRIVATE: jwk.d as string, VAPID_SUBJECT: 'mailto:a@b.c' }
    const header = await vapidAuthorization('https://push.example.com/abc', env, 1_000_000)
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header)
    expect(m !== null).toBe(true)
    const [, h, c, s, k] = m as RegExpExecArray
    expect(k).toBe(env.VAPID_PUBLIC)
    const claims = JSON.parse(text(b64urlDecode(c as string)))
    expect(claims.aud).toBe('https://push.example.com')
    expect(claims.exp).toBe(1_000_000 + 12 * 3600)
    const ok = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, kp.publicKey, bytes(b64urlDecode(s as string)), enc.encode(`${h}.${c}`))
    expect(ok).toBe(true)
  })
})
