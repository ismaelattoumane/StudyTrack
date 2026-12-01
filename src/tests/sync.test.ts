// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest'
import type { StorageRepository, BackupData } from '../services/storage'
import { connect, syncNow } from '../services/sync/sync'
import { getSnapshot, loadConfig } from '../services/sync/syncStore'

const T = '2026-12-01T10:00:00.000Z'
const PASS = 'une phrase secrete assez longue'
const URL_BASE = 'https://sync.test'

/** Dépôt en mémoire : juste ce qu'utilisent exportBackup / importBackup. */
function makeRepo(): StorageRepository & { data: BackupData } {
  const data: BackupData = { subjects: [], evaluations: [], chapters: [], notions: [], revisionSessions: [], objectives: [], settings: null, planner: null }
  const repo = {
    data,
    getSubjects: async () => data.subjects,
    getEvaluations: async () => data.evaluations,
    getChapters: async () => data.chapters,
    getNotions: async () => data.notions,
    getRevisionSessions: async () => data.revisionSessions,
    getObjectives: async () => data.objectives,
    getSettings: async () => data.settings,
    getPlanner: async () => data.planner,
    replaceAll: async (d: BackupData) => {
      Object.assign(data, d)
    },
  }
  return repo as unknown as StorageRepository & { data: BackupData }
}

function subject(id: string, name: string) {
  return { id, name, category: 'tronc' as const, color: '#38bdf8', targetAverage: null, isArchived: false, createdAt: T, updatedAt: T }
}

/** localStorage par appareil. */
function fakeStorage() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}

// Serveur : le vrai worker.js avec un KV en mémoire.
const kv = new Map<string, string>()
const env = {
  ALLOWED_ORIGINS: '*',
  DATA: {
    get: async (k: string, type?: string) => {
      const v = kv.get(k)
      if (v === undefined) return null
      return type === 'json' ? JSON.parse(v) : v
    },
    put: async (k: string, v: string) => void kv.set(k, v),
  },
}
type Worker = { default: { fetch: (r: Request, e: typeof env) => Promise<Response> } }
let worker: Worker

beforeEach(async () => {
  kv.clear()
  worker ??= (await import(/* @vite-ignore */ new URL('../../sync-worker/worker.js', import.meta.url).href)) as Worker
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => worker.default.fetch(new Request(String(input), init), env)) as typeof fetch
})

function asDevice(storage: ReturnType<typeof fakeStorage>) {
  ;(globalThis as { localStorage: unknown }).localStorage = storage
}

const noop = async () => {}

describe('synchronisation entre deux appareils', () => {
  it('A envoie, B (vide) récupère les mêmes données', async () => {
    const a = makeRepo()
    const sa = fakeStorage()
    a.data.subjects = [subject('s1', 'Maths')]
    asDevice(sa)
    expect(await connect(a, URL_BASE, PASS, noop)).toBeNull()
    expect(getSnapshot().status).toBe('idle')
    expect(loadConfig()?.lastRevision).toBe(1)

    const b = makeRepo()
    const sb = fakeStorage()
    asDevice(sb)
    expect(await connect(b, URL_BASE, PASS, noop)).toBeNull()
    expect(b.data.subjects.map((s) => s.name)).toEqual(['Maths'])
  })

  it('une modification sur A arrive sur B', async () => {
    const a = makeRepo(), b = makeRepo()
    const sa = fakeStorage(), sb = fakeStorage()
    a.data.subjects = [subject('s1', 'Maths')]
    asDevice(sa)
    await connect(a, URL_BASE, PASS, noop)
    asDevice(sb)
    await connect(b, URL_BASE, PASS, noop)

    asDevice(sa)
    a.data.subjects = [subject('s1', 'Maths'), subject('s2', 'Physique')]
    await syncNow(a, noop)
    asDevice(sb)
    await syncNow(b, noop)
    expect(b.data.subjects.map((s) => s.name)).toEqual(['Maths', 'Physique'])
    expect(getSnapshot().status).toBe('idle')
  })

  it('des modifications des deux côtés : conflit signalé, rien n’est écrasé, puis résolution', async () => {
    const a = makeRepo(), b = makeRepo()
    const sa = fakeStorage(), sb = fakeStorage()
    a.data.subjects = [subject('s1', 'Maths')]
    asDevice(sa)
    await connect(a, URL_BASE, PASS, noop)
    asDevice(sb)
    await connect(b, URL_BASE, PASS, noop)

    asDevice(sa)
    a.data.subjects = [subject('s1', 'Maths A')]
    await syncNow(a, noop)
    asDevice(sb)
    b.data.subjects = [subject('s1', 'Maths B')]
    await syncNow(b, noop)
    expect(getSnapshot().status).toBe('conflict')
    expect(b.data.subjects[0]!.name).toBe('Maths B') // intact

    await syncNow(b, noop, 'remote')
    expect(b.data.subjects[0]!.name).toBe('Maths A')
    expect(getSnapshot().status).toBe('idle')

    // résolution inverse : garder la version locale
    b.data.subjects = [subject('s1', 'Maths B2')]
    asDevice(sa)
    a.data.subjects = [subject('s1', 'Maths A2')]
    await syncNow(a, noop)
    asDevice(sb)
    await syncNow(b, noop)
    expect(getSnapshot().status).toBe('conflict')
    await syncNow(b, noop, 'local')
    asDevice(sa)
    await syncNow(a, noop)
    expect(a.data.subjects[0]!.name).toBe('Maths B2')
  })

  it('première connexion d’un appareil non vide sur un serveur rempli : conflit, pas d’écrasement', async () => {
    const a = makeRepo(), b = makeRepo()
    const sa = fakeStorage(), sb = fakeStorage()
    a.data.subjects = [subject('s1', 'Maths')]
    asDevice(sa)
    await connect(a, URL_BASE, PASS, noop)
    b.data.subjects = [subject('x', 'Autre')]
    asDevice(sb)
    await connect(b, URL_BASE, PASS, noop)
    expect(getSnapshot().status).toBe('conflict')
    expect(b.data.subjects[0]!.name).toBe('Autre')
  })

  it('données corrompues sur le serveur : erreur lisible, données locales intactes', async () => {
    const a = makeRepo(), b = makeRepo()
    const sa = fakeStorage(), sb = fakeStorage()
    a.data.subjects = [subject('s1', 'Maths')]
    asDevice(sa)
    await connect(a, URL_BASE, PASS, noop)
    for (const [k, v] of kv) {
      const rec = JSON.parse(v)
      rec.payload.data = rec.payload.data.slice(0, -8) + 'AAAAAAAA'
      kv.set(k, JSON.stringify(rec))
    }
    asDevice(sb)
    await connect(b, URL_BASE, PASS, noop)
    expect(getSnapshot().status).toBe('error')
    expect(b.data.subjects).toEqual([])
  })

  it('serveur injoignable : erreur lisible, aucune perte', async () => {
    const a = makeRepo()
    asDevice(fakeStorage())
    a.data.subjects = [subject('s1', 'Maths')]
    globalThis.fetch = (async () => {
      throw new TypeError('network')
    }) as typeof fetch
    const err = await connect(a, URL_BASE, PASS, noop)
    expect(err).toContain('injoignable')
    expect(a.data.subjects).toHaveLength(1)
  })

  it('refuse une phrase secrète trop courte et n’enregistre rien', async () => {
    const a = makeRepo()
    asDevice(fakeStorage())
    expect(await connect(a, URL_BASE, 'court', noop)).not.toBeNull()
    expect(loadConfig()).toBeNull()
  })

  it('le serveur ne contient que des données chiffrées', async () => {
    const a = makeRepo()
    asDevice(fakeStorage())
    a.data.subjects = [subject('s1', 'MatiereTresSecrete')]
    await connect(a, URL_BASE, PASS, noop)
    const stored = [...kv.values()].join('')
    expect(stored.includes('MatiereTresSecrete')).toBe(false)
    expect(stored.includes(PASS)).toBe(false)
  })
})

