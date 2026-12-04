// Génère la paire de clés VAPID. Usage : node scripts/generate-vapid.mjs
import { webcrypto as crypto } from 'node:crypto'

const b64url = (bytes) => Buffer.from(bytes).toString('base64url')
const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const pub = new Uint8Array(await crypto.subtle.exportKey('raw', publicKey))
const jwk = await crypto.subtle.exportKey('jwk', privateKey)

console.log('Clé publique  (VAPID_PUBLIC) :', b64url(pub))
console.log('Clé privée    (VAPID_PRIVATE):', jwk.d)
console.log('\nEnsuite, dans le dossier sync-worker :')
console.log('  npx wrangler secret put VAPID_PUBLIC    (colle la clé publique)')
console.log('  npx wrangler secret put VAPID_PRIVATE   (colle la clé privée)')
