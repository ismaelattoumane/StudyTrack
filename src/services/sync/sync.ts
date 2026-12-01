import type { StorageRepository } from '../storage'
import { exportBackup, importBackup, parseBackupText, type BackupFile } from '../backup/backup'
import { checkPassphrase, decryptText, deriveKeys, encryptText } from './crypto'
import { ConflictError, fetchRemote, normalizeServerUrl, pushRemote } from './syncClient'
import { decideSync, hashBackup, isEmptyBackup } from './syncCore'
import { loadConfig, saveConfig, setSnapshot, type SyncConfig } from './syncStore'

let inFlight: Promise<void> | null = null

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** Enregistre la connexion (après contrôle du serveur et de la phrase secrète) puis lance une première synchronisation. */
export async function connect(repo: StorageRepository, serverUrl: string, passphrase: string, onChanged: () => Promise<void>): Promise<string | null> {
  const weak = checkPassphrase(passphrase)
  if (weak) return weak
  let url: string
  try {
    url = normalizeServerUrl(serverUrl)
    const { token } = await deriveKeys(passphrase)
    await fetchRemote(url, token) // vérifie que le serveur répond
  } catch (e) {
    return message(e)
  }
  saveConfig({ serverUrl: url, passphrase, lastRevision: null, lastHash: null, lastSyncAt: null })
  setSnapshot({ status: 'idle', message: null, lastSyncAt: null })
  await syncNow(repo, onChanged)
  return null
}

export function disconnect(): void {
  saveConfig(null)
  setSnapshot({ status: 'off', message: null, lastSyncAt: null })
}

async function pull(repo: StorageRepository, config: SyncConfig, token: string, key: CryptoKey, onChanged: () => Promise<void>): Promise<void> {
  const remote = await fetchRemote(config.serverUrl, token)
  if (!remote.payload) throw new Error('Aucune donnée sur le serveur')
  const text = await decryptText(remote.payload, key)
  // validation complète avant de toucher aux données locales ; en cas d'échec, rien n'est modifié
  const file: BackupFile = parseBackupText(text)
  await importBackup(repo, file)
  await onChanged()
  const after = await exportBackup(repo)
  saveConfig({ ...config, lastRevision: remote.revision, lastHash: await hashBackup(after), lastSyncAt: new Date().toISOString() })
}

async function push(repo: StorageRepository, config: SyncConfig, token: string, key: CryptoKey, expectedRevision: number): Promise<void> {
  const file = await exportBackup(repo)
  const payload = await encryptText(JSON.stringify(file), key)
  const res = await pushRemote(config.serverUrl, token, payload, expectedRevision)
  saveConfig({ ...config, lastRevision: res.revision, lastHash: await hashBackup(file), lastSyncAt: res.updatedAt })
}

/**
 * Synchronise cet appareil avec le serveur.
 * `resolve` sert à trancher un conflit déjà signalé : garder les données de cet appareil ou celles du serveur.
 */
export function syncNow(repo: StorageRepository, onChanged: () => Promise<void>, resolve?: 'local' | 'remote'): Promise<void> {
  if (inFlight) return inFlight
  inFlight = run(repo, onChanged, resolve).finally(() => {
    inFlight = null
  })
  return inFlight
}

async function run(repo: StorageRepository, onChanged: () => Promise<void>, resolve?: 'local' | 'remote'): Promise<void> {
  const config = loadConfig()
  if (!config) {
    setSnapshot({ status: 'off', message: null })
    return
  }
  setSnapshot({ status: 'syncing', message: null })
  try {
    const { token, key } = await deriveKeys(config.passphrase)
    const remote = await fetchRemote(config.serverUrl, token)
    const local = await exportBackup(repo)
    const localHash = await hashBackup(local)

    let action = decideSync({ lastRevision: config.lastRevision, lastHash: config.lastHash, remoteRevision: remote.revision, localHash, localEmpty: isEmptyBackup(local) })
    if (action === 'conflict' && resolve) action = resolve === 'local' ? 'push' : 'pull'

    if (action === 'conflict') {
      setSnapshot({
        status: 'conflict',
        message: 'Les données de cet appareil et celles du serveur ont changé toutes les deux. Choisissez la version à garder.',
      })
      return
    }
    if (action === 'push') {
      try {
        await push(repo, config, token, key, remote.revision)
      } catch (e) {
        if (e instanceof ConflictError) {
          setSnapshot({ status: 'conflict', message: 'Le serveur a reçu des données plus récentes pendant l’envoi. Choisissez la version à garder.' })
          return
        }
        throw e
      }
    } else if (action === 'pull') {
      await pull(repo, config, token, key, onChanged)
    }
    setSnapshot({ status: 'idle', message: null, lastSyncAt: loadConfig()?.lastSyncAt ?? config.lastSyncAt })
  } catch (e) {
    setSnapshot({ status: 'error', message: message(e) })
  }
}
