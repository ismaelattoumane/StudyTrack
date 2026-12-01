/**
 * Serveur de synchronisation StudyTrack (Cloudflare Workers + KV).
 *
 * Il ne voit que des données CHIFFRÉES dans le navigateur (AES-GCM) : sans votre phrase secrète,
 * le contenu est illisible, y compris pour vous sur le tableau de bord Cloudflare.
 * Un « jeton » dérivé de la phrase secrète sert d'identifiant : pas de compte, pas d'e-mail.
 *
 * GET  /data  -> { revision, updatedAt, payload } (revision 0 si rien n'est stocké)
 * PUT  /data  -> enregistre { payload } ; l'en-tête If-Match doit valoir la révision actuelle (sinon 409)
 */

const MAX_BYTES = 6 * 1024 * 1024
const TOKEN_RE = /^[0-9a-f]{64}$/

function corsHeaders(request, env) {
  const allowed = (env.ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean)
  const origin = request.headers.get('Origin') || ''
  const allow = allowed.includes('*') ? '*' : allowed.includes(origin) ? origin : allowed[0] || ''
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, If-Match',
    'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

    const url = new URL(request.url)
    if (url.pathname !== '/data') return json({ error: 'Not found' }, 404, cors)

    const auth = request.headers.get('Authorization') || ''
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
    if (!TOKEN_RE.test(token)) return json({ error: 'Jeton invalide' }, 401, cors)
    // le jeton n'est jamais stocké tel quel : la clé KV en est le hachage
    const key = `u:${await sha256Hex(token)}`

    if (request.method === 'GET') {
      const record = await env.DATA.get(key, 'json')
      return json(record ?? { revision: 0 }, 200, cors)
    }

    if (request.method === 'PUT') {
      const declared = Number(request.headers.get('Content-Length') || 0)
      if (declared > MAX_BYTES) return json({ error: 'Données trop volumineuses' }, 413, cors)
      const text = await request.text()
      if (text.length > MAX_BYTES) return json({ error: 'Données trop volumineuses' }, 413, cors)

      let body
      try {
        body = JSON.parse(text)
      } catch {
        return json({ error: 'JSON invalide' }, 400, cors)
      }
      const p = body && body.payload
      if (!p || typeof p.iv !== 'string' || typeof p.data !== 'string') return json({ error: 'Format invalide' }, 400, cors)

      const current = (await env.DATA.get(key, 'json')) ?? { revision: 0 }
      const ifMatch = Number(request.headers.get('If-Match'))
      if (!Number.isInteger(ifMatch) || ifMatch !== current.revision) {
        return json({ error: 'Conflit', revision: current.revision }, 409, cors)
      }
      const record = { revision: current.revision + 1, updatedAt: new Date().toISOString(), payload: { iv: p.iv, data: p.data } }
      await env.DATA.put(key, JSON.stringify(record))
      return json({ revision: record.revision, updatedAt: record.updatedAt }, 200, cors)
    }

    return json({ error: 'Méthode non autorisée' }, 405, cors)
  },
}
