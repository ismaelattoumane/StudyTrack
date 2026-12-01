import type { BackupFile } from '../backup/backup'

/** Ce qu'il faut faire lors d'une synchronisation. */
export type SyncAction = 'nothing' | 'push' | 'pull' | 'conflict'

export interface SyncState {
  /** Dernière révision serveur connue de cet appareil (null = jamais synchronisé). */
  lastRevision: number | null
  /** Empreinte des données locales à la dernière synchronisation. */
  lastHash: string | null
}

export interface DecideInput extends SyncState {
  /** Révision actuelle sur le serveur (0 = rien de stocké). */
  remoteRevision: number
  localHash: string
  /** Vrai si cet appareil n'a encore aucune donnée. */
  localEmpty: boolean
}

/**
 * Décide de l'action de synchronisation. Jamais d'écrasement silencieux :
 * si les deux côtés ont changé, c'est un conflit que l'utilisateur tranche.
 */
export function decideSync(i: DecideInput): SyncAction {
  const localChanged = i.lastHash === null ? !i.localEmpty : i.localHash !== i.lastHash

  if (i.remoteRevision === 0) {
    // Serveur vide : on y dépose les données locales, s'il y en a.
    return i.localEmpty ? 'nothing' : 'push'
  }
  if (i.lastRevision === null) {
    // Première connexion de cet appareil, serveur déjà rempli.
    return i.localEmpty ? 'pull' : 'conflict'
  }
  if (i.remoteRevision < i.lastRevision) return 'conflict' // le serveur a été vidé ou remplacé
  if (i.remoteRevision === i.lastRevision) return localChanged ? 'push' : 'nothing'
  return localChanged ? 'conflict' : 'pull'
}

/** Vrai si la sauvegarde ne contient aucune donnée utilisateur. */
export function isEmptyBackup(file: BackupFile): boolean {
  const p = file.planner
  return (
    file.subjects.length === 0 &&
    file.evaluations.length === 0 &&
    file.chapters.length === 0 &&
    file.notions.length === 0 &&
    file.revisionSessions.length === 0 &&
    file.objectives.length === 0 &&
    file.settings === null &&
    (p === null || (p.exams.length === 0 && p.schedule.length === 0 && p.planItems.length === 0 && Object.keys(p.bac.examGrades).length === 0 && Object.keys(p.bac.premiereAverages).length === 0 && Object.keys(p.bac.terminaleOverrides).length === 0))
  )
}

/** JSON déterministe (clés triées) pour comparer deux jeux de données. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    return `{${Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

/** Empreinte des données (la date d'export, qui change à chaque export, est ignorée). */
export async function hashBackup(file: BackupFile): Promise<string> {
  const { exportedAt: _ignored, ...rest } = file
  void _ignored
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stableStringify(rest)))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
