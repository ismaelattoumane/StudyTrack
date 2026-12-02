/**
 * Serveur de synchronisation StudyTrack (Cloudflare Workers + KV).
 *
 * Il ne voit que des données CHIFFRÉES dans le navigateur (AES-GCM) : sans votre phrase secrète,
 * le contenu est illisible, y compris pour vous sur le tableau de bord Cloudflare.
 * Un « jeton » dérivé de la phrase secrète sert d'identifiant : pas de compte, pas d'e-mail.
 *
 * GET  /data  -> { revision, updatedAt, payload } (revision 0 si rien n'est stocké)
 * PUT  /data  -> enregistre { payload } ; l'en-tête If-Match doit valoir la révision actuelle (sinon 409)
 * POST /chat  -> assistant IA (Workers AI, offre gratuite). Corps : { messages: [{ role, content }] }.
 *               Réservé aux jetons ayant déjà synchronisé (donc connus du serveur) ; 60 questions par jour.
 */

const CHAT_MODEL_DEFAULT = '@cf/google/gemma-4-26b-a4b-it'
const CHAT_DAILY_LIMIT = 60
const CHAT_MAX_BYTES = 40 * 1024
const CHAT_ROLES = ['system', 'user', 'assistant']

const MAX_BYTES = 6 * 1024 * 1024
const TOKEN_RE = /^[0-9a-f]{64}$/

function corsHeaders(request, env) {
  const allowed = (env.ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean)
  const origin = request.headers.get('Origin') || ''
  const allow = allowed.includes('*') ? '*' : allowed.includes(origin) ? origin : allowed[0] || ''
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, If-Match',
    'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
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

/** Les modèles Workers AI n'ont pas tous le même format de réponse : on essaie les formats connus. */
function extractReply(out) {
  if (typeof out === 'string') return out
  if (!out || typeof out !== 'object') return null
  const asText = (v) => {
    if (typeof v === 'string') return v
    if (Array.isArray(v)) return v.map((p) => (typeof p === 'string' ? p : p && typeof p.text === 'string' ? p.text : '')).join('')
    return null
  }
  const candidates = [
    out.response,
    out.result && out.result.response,
    out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content,
    out.choices && out.choices[0] && out.choices[0].text,
    out.output_text,
    Array.isArray(out.output) ? out.output.filter((o) => o && o.type === 'message').map((o) => asText(o.content) || '').join('') : null,
  ]
  for (const c of candidates) {
    const t = asText(c)
    if (typeof t === 'string' && t.trim() !== '') return t
  }
  return null
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

    const url = new URL(request.url)
    if (url.pathname !== '/data' && url.pathname !== '/chat') return json({ error: 'Not found' }, 404, cors)

    const auth = request.headers.get('Authorization') || ''
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
    if (!TOKEN_RE.test(token)) return json({ error: 'Jeton invalide' }, 401, cors)
    // le jeton n'est jamais stocké tel quel : la clé KV en est le hachage
    const key = `u:${await sha256Hex(token)}`

    if (url.pathname === '/chat') {
      if (request.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405, cors)
      if (!env.AI) return json({ error: 'L’IA n’est pas activée sur ce serveur (voir sync-worker/README.md)' }, 501, cors)
      // jeton inconnu (jamais synchronisé) : refusé, pour que personne d'autre n'use votre quota gratuit
      if ((await env.DATA.get(key)) === null) return json({ error: 'Activez d’abord la synchronisation depuis Paramètres' }, 403, cors)

      const text = await request.text()
      if (text.length > CHAT_MAX_BYTES) return json({ error: 'Question trop longue' }, 413, cors)
      let body
      try {
        body = JSON.parse(text)
      } catch {
        return json({ error: 'JSON invalide' }, 400, cors)
      }
      const messages = body && body.messages
      if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20 || !messages.every((m) => m && CHAT_ROLES.includes(m.role) && typeof m.content === 'string')) {
        return json({ error: 'Format invalide' }, 400, cors)
      }

      const day = new Date().toISOString().slice(0, 10)
      const counterKey = `chat:${key}:${day}`
      const used = Number((await env.DATA.get(counterKey)) || 0)
      if (used >= CHAT_DAILY_LIMIT) return json({ error: 'Limite de questions atteinte pour aujourd’hui' }, 429, cors)
      await env.DATA.put(counterKey, String(used + 1), { expirationTtl: 172800 })

      try {
        const out = await env.AI.run(env.CHAT_MODEL || CHAT_MODEL_DEFAULT, { messages, max_tokens: 1500, temperature: 0.3 })
        const reply = extractReply(out)
        if (reply === null) {
          const finish = out && out.choices && out.choices[0] && out.choices[0].finish_reason
          const keys = out && typeof out === 'object' ? Object.keys(out).join(',') : typeof out
          console.log('Réponse IA vide', JSON.stringify(out).slice(0, 500))
          return json({ error: `Réponse vide de l’IA (format : ${keys}${finish ? `, fin : ${finish}` : ''})` }, 502, cors)
        }
        return json({ reply, remaining: CHAT_DAILY_LIMIT - used - 1 }, 200, cors)
      } catch (e) {
        return json({ error: 'L’IA est indisponible (quota gratuit du jour atteint ?)' }, 502, cors)
      }
    }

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
