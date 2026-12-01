import type { EncryptedPayload } from './crypto'

export interface RemoteRecord {
  /** 0 = rien n'est stocké sur le serveur. */
  revision: number
  updatedAt?: string
  payload?: EncryptedPayload
}

export class ConflictError extends Error {
  readonly revision: number
  constructor(revision: number) {
    super('Le serveur a reçu des données plus récentes entre-temps')
    this.name = 'ConflictError'
    this.revision = revision
  }
}

function endpoint(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/data`
}

/** Vérifie et normalise l'adresse du serveur. Lève une Error lisible si invalide. */
export function normalizeServerUrl(input: string): string {
  let u: URL
  try {
    u = new URL(input.trim())
  } catch {
    throw new Error('Adresse du serveur invalide (exemple : https://studytrack-sync.nom.workers.dev)')
  }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) throw new Error('L’adresse du serveur doit commencer par https://')
  return `${u.origin}${u.pathname.replace(/\/+$/, '')}`
}

async function readError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string }
    if (body.error) return body.error
  } catch {
    // corps non JSON
  }
  return `erreur ${res.status}`
}

export async function fetchRemote(baseUrl: string, token: string): Promise<RemoteRecord> {
  let res: Response
  try {
    res = await fetch(endpoint(baseUrl), { headers: { Authorization: `Bearer ${token}` } })
  } catch {
    throw new Error('Serveur injoignable : vérifiez votre connexion et l’adresse du serveur')
  }
  if (!res.ok) throw new Error(`Synchronisation impossible (${await readError(res)})`)
  const body = (await res.json()) as RemoteRecord
  if (typeof body.revision !== 'number') throw new Error('Réponse du serveur invalide')
  return body
}

/** Envoie les données ; `expectedRevision` protège contre l'écrasement d'une version plus récente. */
export async function pushRemote(baseUrl: string, token: string, payload: EncryptedPayload, expectedRevision: number): Promise<{ revision: number; updatedAt: string }> {
  let res: Response
  try {
    res = await fetch(endpoint(baseUrl), {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'If-Match': String(expectedRevision) },
      body: JSON.stringify({ payload }),
    })
  } catch {
    throw new Error('Serveur injoignable : vérifiez votre connexion et l’adresse du serveur')
  }
  if (res.status === 409) {
    const body = (await res.json()) as { revision?: number }
    throw new ConflictError(typeof body.revision === 'number' ? body.revision : expectedRevision + 1)
  }
  if (!res.ok) throw new Error(`Envoi impossible (${await readError(res)})`)
  return (await res.json()) as { revision: number; updatedAt: string }
}
