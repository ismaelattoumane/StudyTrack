/** Fichiers reçus de l'extension Pronote (ou d'ailleurs) en attente d'être importés. */
export interface IncomingFile {
  name: string
  text: string
}

const MAX_FILES = 4
const MAX_CHARS = 2_000_000

let pending: IncomingFile[] = []
const listeners = new Set<() => void>()

/** Valide un message `studytrack-import` ; renvoie les fichiers utilisables (peut être vide). */
export function parseIncoming(data: unknown): IncomingFile[] {
  if (!data || typeof data !== 'object') return []
  const d = data as { type?: unknown; files?: unknown }
  if (d.type !== 'studytrack-import' || !Array.isArray(d.files)) return []
  const out: IncomingFile[] = []
  for (const f of d.files.slice(0, MAX_FILES)) {
    if (!f || typeof f !== 'object') continue
    const { name, text } = f as { name?: unknown; text?: unknown }
    if (typeof text !== 'string' || text.length === 0 || text.length > MAX_CHARS) continue
    out.push({ name: typeof name === 'string' && name.length > 0 ? name.slice(0, 120) : 'pronote.csv', text })
  }
  return out
}

export function pushIncoming(files: IncomingFile[]): void {
  if (files.length === 0) return
  pending = [...pending, ...files]
  listeners.forEach((l) => l())
}

export function takeIncoming(): IncomingFile[] {
  const p = pending
  pending = []
  return p
}

export function hasIncoming(): boolean {
  return pending.length > 0
}

export function subscribeIncoming(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
