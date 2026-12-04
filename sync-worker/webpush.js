/**
 * Web Push minimal pour Cloudflare Workers (aucune dépendance) :
 * - signature VAPID (JWT ES256) pour s'identifier auprès du service de push du navigateur ;
 * - chiffrement du message en aes128gcm (RFC 8291).
 */

const enc = new TextEncoder()

export function b64urlEncode(bytes) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function b64urlDecode(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4)
  const bin = atob((str + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

async function hkdf(secret, salt, info, length) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8)
  return new Uint8Array(bits)
}

/** Chiffre `payload` (texte) pour un abonnement { keys: { p256dh, auth } }. Les options ne servent qu'aux tests. */
export async function encryptPayload(subscription, payload, options = {}) {
  const uaPublic = b64urlDecode(subscription.keys.p256dh)
  const authSecret = b64urlDecode(subscription.keys.auth)
  const asKeys = options.keyPair || (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']))
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', asKeys.publicKey))
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asKeys.privateKey, 256))

  const ikm = await hkdf(ecdh, authSecret, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32)
  const salt = options.salt || crypto.getRandomValues(new Uint8Array(16))
  const cek = await hkdf(ikm, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(ikm, salt, enc.encode('Content-Encoding: nonce\0'), 12)

  const plaintext = concat(enc.encode(payload), new Uint8Array([2])) // 0x02 : dernier (et seul) bloc
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plaintext))

  const rs = new Uint8Array([0, 0, 0x10, 0]) // taille de bloc 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher)
}

/** En-tête Authorization VAPID pour l'adresse de push `endpoint`. */
export async function vapidAuthorization(endpoint, env, nowSeconds = Math.floor(Date.now() / 1000)) {
  const pub = b64urlDecode(env.VAPID_PUBLIC)
  const jwk = { kty: 'EC', crv: 'P-256', d: env.VAPID_PRIVATE, x: b64urlEncode(pub.slice(1, 33)), y: b64urlEncode(pub.slice(33, 65)), ext: true }
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const header = b64urlEncode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const claims = b64urlEncode(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSeconds + 12 * 3600, sub: env.VAPID_SUBJECT || 'mailto:studytrack@example.com' })))
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${header}.${claims}`)))
  return `vapid t=${header}.${claims}.${b64urlEncode(sig)}, k=${env.VAPID_PUBLIC}`
}

/** Envoie une notification. Renvoie { ok, gone } : gone = l'abonnement n'existe plus (à supprimer). */
export async function sendPush(subscription, message, env) {
  const body = await encryptPayload(subscription, JSON.stringify(message))
  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidAuthorization(subscription.endpoint, env),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '3600',
      Urgency: 'normal',
    },
    body,
  })
  return { ok: res.ok, gone: res.status === 404 || res.status === 410, status: res.status }
}
