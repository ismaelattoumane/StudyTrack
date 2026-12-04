import { serverFetch } from './assistant/client'
import type { PushReminder } from './pushReminders'

const FLAG = 'studytrack.push'

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined'
}

export function pushEnabled(): boolean {
  try {
    return localStorage.getItem(FLAG) === '1'
  } catch {
    return false
  }
}

function setFlag(on: boolean): void {
  try {
    if (on) localStorage.setItem(FLAG, '1')
    else localStorage.removeItem(FLAG)
  } catch {
    /* stockage indisponible */
  }
}

function keyToBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4)
  const raw = atob((b64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

async function readError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string }
    return body.error ?? `Erreur ${res.status}`
  } catch {
    return `Erreur ${res.status}`
  }
}

/** Demande l'autorisation, abonne cet appareil et envoie les rappels. Lève une Error au message lisible. */
export async function enablePush(reminders: PushReminder[]): Promise<void> {
  if (!pushSupported()) throw new Error('Ce navigateur ne gère pas les notifications. Sur iPhone : installe d’abord l’appli sur l’écran d’accueil.')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Notifications refusées : autorise-les dans les réglages du téléphone.')
  const keyRes = await serverFetch('/push')
  if (!keyRes.ok) throw new Error(await readError(keyRes))
  const { publicKey } = (await keyRes.json()) as { publicKey: string }
  const reg = await navigator.serviceWorker.ready
  const existing = await reg.pushManager.getSubscription()
  const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) }))
  const res = await serverFetch('/push', { method: 'PUT', body: JSON.stringify({ subscription: sub.toJSON(), reminders }) })
  if (!res.ok) throw new Error(await readError(res))
  setFlag(true)
}

export async function disablePush(): Promise<void> {
  setFlag(false)
  try {
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    await sub?.unsubscribe()
  } catch {
    /* rien à désabonner */
  }
  await serverFetch('/push', { method: 'DELETE' }).catch(() => undefined)
}

/** Met à jour la liste des rappels côté serveur (silencieux en cas d'échec : on réessaiera au prochain changement). */
export async function syncReminders(reminders: PushReminder[]): Promise<void> {
  if (!pushSupported() || !pushEnabled() || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    if (!sub) return
    await serverFetch('/push', { method: 'PUT', body: JSON.stringify({ subscription: sub.toJSON(), reminders }) })
  } catch {
    /* hors ligne ou serveur indisponible */
  }
}
