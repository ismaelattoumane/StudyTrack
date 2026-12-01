/** État de la synchronisation, observable depuis React (useSyncExternalStore) sans passer par des effets. */

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error' | 'conflict'

export interface SyncSnapshot {
  status: SyncStatus
  message: string | null
  lastSyncAt: string | null
}

const STORAGE_KEY = 'studytrack.sync'

export interface SyncConfig {
  serverUrl: string
  passphrase: string
  lastRevision: number | null
  lastHash: string | null
  lastSyncAt: string | null
}

export function loadConfig(): SyncConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const c = JSON.parse(raw) as Partial<SyncConfig>
    if (typeof c.serverUrl !== 'string' || typeof c.passphrase !== 'string') return null
    return {
      serverUrl: c.serverUrl,
      passphrase: c.passphrase,
      lastRevision: typeof c.lastRevision === 'number' ? c.lastRevision : null,
      lastHash: typeof c.lastHash === 'string' ? c.lastHash : null,
      lastSyncAt: typeof c.lastSyncAt === 'string' ? c.lastSyncAt : null,
    }
  } catch {
    return null
  }
}

export function saveConfig(config: SyncConfig | null): void {
  try {
    if (config) localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // stockage indisponible (navigation privée…) : la synchronisation reste utilisable pour la session
  }
}

let snapshot: SyncSnapshot = (() => {
  const c = loadConfig()
  return { status: c ? 'idle' : 'off', message: null, lastSyncAt: c?.lastSyncAt ?? null }
})()
const listeners = new Set<() => void>()

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getSnapshot(): SyncSnapshot {
  return snapshot
}

export function setSnapshot(next: Partial<SyncSnapshot>): void {
  snapshot = { ...snapshot, ...next }
  for (const l of listeners) l()
}
