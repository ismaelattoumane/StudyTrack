import { serverFetch } from './assistant/client'

const MAX_SIDE = 1400
const QUALITY = 0.8

/** Réduit une photo (côté max 1400 px, JPEG) pour qu'elle soit légère à envoyer. */
export async function photoToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Ce fichier n’est pas une image')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('Image illisible (essaie une photo JPEG ou PNG)')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Traitement de l’image impossible sur cet appareil')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', QUALITY)
}

/** Envoie la photo au serveur, qui renvoie le texte lu par l'IA. */
export async function transcribePhoto(dataUrl: string, signal?: AbortSignal): Promise<string> {
  const res = await serverFetch('/vision', { method: 'POST', body: JSON.stringify({ image: dataUrl }), signal })
  let body: { text?: string; error?: string } = {}
  try {
    body = (await res.json()) as typeof body
  } catch {
    /* réponse non JSON */
  }
  if (!res.ok) throw new Error(body.error ?? `Erreur ${res.status}`)
  if (!body.text || body.text.trim().length < 10) throw new Error('Presque rien n’a été lu sur la photo. Rapproche-toi et vérifie l’éclairage.')
  return body.text
}
