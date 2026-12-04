/**
 * Serveur de synchronisation StudyTrack (Cloudflare Workers + KV).
 *
 * Il ne voit que des données CHIFFRÉES dans le navigateur (AES-GCM) : sans votre phrase secrète,
 * le contenu est illisible, y compris pour vous sur le tableau de bord Cloudflare.
 * Un « jeton » dérivé de la phrase secrète sert d'identifiant : pas de compte, pas d'e-mail.
 *
 * GET  /data  -> { revision, updatedAt, payload } (revision 0 si rien n'est stocké)
 * PUT  /data  -> enregistre { payload } ; l'en-tête If-Match doit valoir la révision actuelle (sinon 409)
 * GET  /push  -> { publicKey } : clé VAPID à donner au navigateur pour s'abonner aux notifications
 * PUT  /push  -> enregistre { subscription, reminders:[{ id, at (ISO UTC), title, body }] } ; DELETE /push -> désabonne
 *               Un déclencheur toutes les 5 minutes envoie les rappels arrivés à échéance (notifications appli fermée).
 * POST /vision -> { image: data URL } : transcrit une photo de cours (même quota que /chat)
 * POST /chat  -> assistant IA (Workers AI, offre gratuite). Corps : { messages: [{ role, content }] }.
 *               Réservé aux jetons ayant déjà synchronisé (donc connus du serveur) ; 60 questions par jour.
 */

import { sendPush } from './webpush.js'

const CHAT_MODEL_DEFAULT = '@cf/google/gemma-4-26b-a4b-it'
const CHAT_DAILY_LIMIT = 60
const CHAT_MAX_BYTES = 40 * 1024
const CHAT_ROLES = ['system', 'user', 'assistant']
const VISION_MAX_BYTES = 2 * 1024 * 1024
const VISION_PROMPT = 'Transcris fidèlement tout le texte de cette page de cours (en français). Garde les titres, les listes et écris les formules en texte simple. Réponds uniquement par la transcription, sans commentaire.'

/** Vrai pour une image en data URL (JPEG, PNG ou WebP) d'une taille raisonnable. */
export function isImageDataUrl(v) {
  return typeof v === 'string' && v.length <= VISION_MAX_BYTES && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)
}

const MAX_BYTES = 6 * 1024 * 1024
const TOKEN_RE = /^[0-9a-f]{64}$/

const PUSH_MAX_BYTES = 64 * 1024
const PUSH_MAX_REMINDERS = 80
const PUSH_TTL_SECONDS = 60 * 60 * 24 * 45
const PUSH_GRACE_MS = 6 * 60 * 60 * 1000 // un rappel manqué de plus de 6 h est abandonné

/** Valide { subscription, reminders } venant de l'appli ; renvoie l'enregistrement à stocker ou null. */
export function sanitizePush(body) {
  const s = body && body.subscription
  if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || s.endpoint.length > 1000) return null
  if (!s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') return null
  if (!Array.isArray(body.reminders)) return null
  const reminders = []
  for (const r of body.reminders.slice(0, PUSH_MAX_REMINDERS)) {
    if (!r || typeof r.id !== 'string' || typeof r.title !== 'string' || typeof r.body !== 'string') continue
    const t = Date.parse(r.at)
    if (!Number.isFinite(t)) continue
    reminders.push({ id: r.id.slice(0, 80), at: new Date(t).toISOString(), title: r.title.slice(0, 120), body: r.body.slice(0, 240) })
  }
  return { subscription: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, reminders }
}

/** Envoie les rappels arrivés à échéance (appelée par le déclencheur planifié). */
export async function runDueReminders(env, now = Date.now()) {
  let cursor
  let sent = 0
  do {
    const page = await env.DATA.list({ prefix: 'push:', cursor })
    for (const k of page.keys) {
      const record = await env.DATA.get(k.name, 'json')
      if (!record || !record.subscription || !Array.isArray(record.reminders)) continue
      const due = record.reminders.filter((r) => Date.parse(r.at) <= now && Date.parse(r.at) > now - PUSH_GRACE_MS)
      const later = record.reminders.filter((r) => Date.parse(r.at) > now)
      if (due.length === 0 && later.length === record.reminders.length) continue
      let gone = false
      for (const r of due) {
        try {
          const res = await sendPush(record.subscription, { title: r.title, body: r.body, tag: r.id }, env)
          if (res.ok) sent++
          if (res.gone) {
            gone = true
            break
          }
        } catch (e) {
          console.log('Échec de l’envoi', String(e))
        }
      }
      if (gone) await env.DATA.delete(k.name)
      else await env.DATA.put(k.name, JSON.stringify({ ...record, reminders: later }), { expirationTtl: PUSH_TTL_SECONDS })
    }
    cursor = page.list_complete ? undefined : page.cursor
  } while (cursor)
  return sent
}

function corsHeaders(request, env) {
  const allowed = (env.ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean)
  const origin = request.headers.get('Origin') || ''
  const allow = allowed.includes('*') ? '*' : allowed.includes(origin) ? origin : allowed[0] || ''
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, If-Match',
    'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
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
    if (url.pathname !== '/data' && url.pathname !== '/chat' && url.pathname !== '/push' && url.pathname !== '/vision') return json({ error: 'Not found' }, 404, cors)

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

    if (url.pathname === '/vision') {
      if (request.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405, cors)
      if (!env.AI) return json({ error: 'L’IA n’est pas activée sur ce serveur (voir sync-worker/README.md)' }, 501, cors)
      if ((await env.DATA.get(key)) === null) return json({ error: 'Activez d’abord la synchronisation depuis Paramètres' }, 403, cors)
      const text = await request.text()
      if (text.length > VISION_MAX_BYTES + 1024) return json({ error: 'Photo trop lourde' }, 413, cors)
      let body
      try {
        body = JSON.parse(text)
      } catch {
        return json({ error: 'JSON invalide' }, 400, cors)
      }
      if (!body || !isImageDataUrl(body.image)) return json({ error: 'Image invalide (JPEG, PNG ou WebP)' }, 400, cors)

      const day = new Date().toISOString().slice(0, 10)
      const counterKey = `chat:${key}:${day}`
      const used = Number((await env.DATA.get(counterKey)) || 0)
      if (used >= CHAT_DAILY_LIMIT) return json({ error: 'Limite de questions atteinte pour aujourd’hui' }, 429, cors)
      await env.DATA.put(counterKey, String(used + 1), { expirationTtl: 172800 })

      try {
        const out = await env.AI.run(env.VISION_MODEL || env.CHAT_MODEL || CHAT_MODEL_DEFAULT, {
          messages: [{ role: 'user', content: [{ type: 'text', text: VISION_PROMPT }, { type: 'image_url', image_url: { url: body.image } }] }],
          max_tokens: 1500,
          temperature: 0.1,
        })
        const reply = extractReply(out)
        if (reply === null) return json({ error: 'L’IA n’a rien lu sur la photo. Essaie une photo plus nette, bien éclairée.' }, 502, cors)
        return json({ text: reply.trim().slice(0, 8000) }, 200, cors)
      } catch (e) {
        console.log('Échec lecture photo', String(e))
        return json({ error: 'Lecture de la photo impossible avec ce modèle (voir VISION_MODEL dans wrangler.toml) ou quota du jour atteint' }, 502, cors)
      }
    }

    if (url.pathname === '/push') {
      if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE) return json({ error: 'Les notifications ne sont pas activées sur ce serveur (voir sync-worker/README.md)' }, 501, cors)
      if ((await env.DATA.get(key)) === null) return json({ error: 'Activez d’abord la synchronisation depuis Paramètres' }, 403, cors)
      const pushKey = `push:${key.slice(2)}`
      if (request.method === 'GET') return json({ publicKey: env.VAPID_PUBLIC }, 200, cors)
      if (request.method === 'DELETE') {
        await env.DATA.delete(pushKey)
        return json({ ok: true }, 200, cors)
      }
      if (request.method !== 'PUT') return json({ error: 'Méthode non autorisée' }, 405, cors)
      const text = await request.text()
      if (text.length > PUSH_MAX_BYTES) return json({ error: 'Trop volumineux' }, 413, cors)
      let body
      try {
        body = JSON.parse(text)
      } catch {
        return json({ error: 'JSON invalide' }, 400, cors)
      }
      const record = sanitizePush(body)
      if (!record) return json({ error: 'Format invalide' }, 400, cors)
      await env.DATA.put(pushKey, JSON.stringify(record), { expirationTtl: PUSH_TTL_SECONDS })
      return json({ ok: true, reminders: record.reminders.length }, 200, cors)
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

  async scheduled(_event, env, ctx) {
    if (env.VAPID_PUBLIC && env.VAPID_PRIVATE) ctx.waitUntil(runDueReminders(env))
  },
}
