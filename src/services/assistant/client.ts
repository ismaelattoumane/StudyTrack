import { loadConfig } from '../sync/syncStore'
import { deriveKeys } from '../sync/crypto'
import { normalizeServerUrl } from '../sync/syncClient'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

let cachedKeys: { passphrase: string; token: string } | null = null

async function tokenFor(passphrase: string): Promise<string> {
  if (cachedKeys?.passphrase === passphrase) return cachedKeys.token
  const { token } = await deriveKeys(passphrase)
  cachedKeys = { passphrase, token }
  return token
}

/** Requête vers le serveur de synchronisation avec le jeton de l'élève. Lève NOT_CONFIGURED si la synchro n'est pas activée. */
export async function serverFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const config = loadConfig()
  if (!config) throw new Error(NOT_CONFIGURED)
  const base = normalizeServerUrl(config.serverUrl)
  const token = await tokenFor(config.passphrase)
  try {
    return await fetch(`${base}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } })
  } catch {
    throw new Error('Serveur injoignable : vérifie ta connexion')
  }
}

export const NOT_CONFIGURED = 'Active d’abord la synchronisation dans Paramètres : l’assistant utilise le même serveur.'

/** Envoie la conversation au serveur (Workers AI) et renvoie la réponse brute. Lève une Error au message lisible. */
export async function askAssistant(messages: ChatMessage[], signal?: AbortSignal): Promise<string> {
  const config = loadConfig()
  if (!config) throw new Error(NOT_CONFIGURED)
  const base = normalizeServerUrl(config.serverUrl)
  const token = await tokenFor(config.passphrase)
  let res: Response
  try {
    res = await fetch(`${base}/chat`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal,
    })
  } catch {
    throw new Error('Serveur injoignable : vérifie ta connexion')
  }
  let body: { reply?: string; error?: string } = {}
  try {
    body = (await res.json()) as typeof body
  } catch {
    // corps non JSON
  }
  if (!res.ok) throw new Error(body.error ?? `Erreur ${res.status}`)
  if (typeof body.reply !== 'string') throw new Error('Réponse invalide du serveur')
  return body.reply
}
