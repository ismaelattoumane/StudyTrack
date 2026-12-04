// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { runDueReminders, sanitizePush } from '../../sync-worker/worker.js'
import { b64urlEncode } from '../../sync-worker/webpush.js'

const subtle = globalThis.crypto.subtle

class FakeKV {
  store = new Map<string, string>()
  async get(k: string, type?: string) {
    const v = this.store.get(k)
    if (v === undefined) return null
    return type === 'json' ? JSON.parse(v) : v
  }
  async put(k: string, v: string) {
    this.store.set(k, v)
  }
  async delete(k: string) {
    this.store.delete(k)
  }
  async list({ prefix }: { prefix: string }) {
    return { keys: [...this.store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true, cursor: undefined }
  }
}

async function setup() {
  const vk = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const ua = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const env = {
    DATA: new FakeKV(),
    VAPID_PUBLIC: b64urlEncode(new Uint8Array(await subtle.exportKey('raw', vk.publicKey))),
    VAPID_PRIVATE: (await subtle.exportKey('jwk', vk.privateKey)).d as string,
  }
  const subscription = {
    endpoint: 'https://push.example.com/send/abc',
    keys: { p256dh: b64urlEncode(new Uint8Array(await subtle.exportKey('raw', ua.publicKey))), auth: b64urlEncode(globalThis.crypto.getRandomValues(new Uint8Array(16))) },
  }
  return { env, subscription }
}

const NOW = Date.parse('2026-12-04T12:00:00Z')
const iso = (offsetMin: number) => new Date(NOW + offsetMin * 60_000).toISOString()

describe('sanitizePush', () => {
  it('refuse une adresse non https ou un format incorrect', () => {
    expect(sanitizePush({ subscription: { endpoint: 'http://x', keys: { p256dh: 'a', auth: 'b' } }, reminders: [] })).toBe(null)
    expect(sanitizePush({ subscription: { endpoint: 'https://x/y', keys: { p256dh: 'a' } }, reminders: [] })).toBe(null)
    expect(sanitizePush({ subscription: { endpoint: 'https://x/y', keys: { p256dh: 'a', auth: 'b' } }, reminders: 'non' })).toBe(null)
  })
  it('garde les rappels valides et coupe les textes trop longs', () => {
    const r = sanitizePush({
      subscription: { endpoint: 'https://x/y', keys: { p256dh: 'a', auth: 'b' } },
      reminders: [{ id: 'r1', at: iso(5), title: 't'.repeat(500), body: 'b' }, { id: 'r2', at: 'pas une date', title: 't', body: 'b' }, { id: 3 }],
    })
    expect(r?.reminders.length).toBe(1)
    expect(r?.reminders[0]?.title.length).toBe(120)
  })
})

describe('runDueReminders', () => {
  it('envoie les rappels échus, garde les futurs, abandonne les trop anciens', async () => {
    const { env, subscription } = await setup()
    await env.DATA.put('push:abc', JSON.stringify({ subscription, reminders: [{ id: 'a', at: iso(-2), title: 'T', body: 'B' }, { id: 'old', at: iso(-60 * 10), title: 'T', body: 'B' }, { id: 'later', at: iso(60), title: 'T', body: 'B' }] }))
    const calls: string[] = []
    const realFetch = globalThis.fetch
    globalThis.fetch = (async (url: string) => {
      calls.push(String(url))
      return new Response(null, { status: 201 })
    }) as typeof fetch
    try {
      const sent = await runDueReminders(env, NOW)
      expect(sent).toBe(1)
      expect(calls.length).toBe(1)
      const left = JSON.parse((await env.DATA.get('push:abc')) as string)
      expect(left.reminders.map((r: { id: string }) => r.id).join()).toBe('later')
    } finally {
      globalThis.fetch = realFetch
    }
  })

  it('supprime l’abonnement quand le navigateur répond « disparu »', async () => {
    const { env, subscription } = await setup()
    await env.DATA.put('push:abc', JSON.stringify({ subscription, reminders: [{ id: 'a', at: iso(-1), title: 'T', body: 'B' }] }))
    const realFetch = globalThis.fetch
    globalThis.fetch = (async () => new Response(null, { status: 410 })) as typeof fetch
    try {
      await runDueReminders(env, NOW)
      expect(await env.DATA.get('push:abc')).toBe(null)
    } finally {
      globalThis.fetch = realFetch
    }
  })

  it('ne touche à rien quand aucun rappel n’est échu', async () => {
    const { env, subscription } = await setup()
    const rec = JSON.stringify({ subscription, reminders: [{ id: 'later', at: iso(30), title: 'T', body: 'B' }] })
    await env.DATA.put('push:abc', rec)
    expect(await runDueReminders(env, NOW)).toBe(0)
    expect(env.DATA.store.get('push:abc')).toBe(rec)
  })
})

describe('isImageDataUrl', () => {
  it('accepte une image en data URL et refuse le reste', async () => {
    const { isImageDataUrl } = await import('../../sync-worker/worker.js')
    expect(isImageDataUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe(true)
    expect(isImageDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true)
    expect(isImageDataUrl('data:text/html;base64,PGh0bWw+')).toBe(false)
    expect(isImageDataUrl('https://exemple.com/a.jpg')).toBe(false)
    expect(isImageDataUrl('data:image/jpeg;base64,<script>')).toBe(false)
    expect(isImageDataUrl(42)).toBe(false)
  })
})
