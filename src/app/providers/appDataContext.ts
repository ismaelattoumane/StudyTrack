import { createContext } from 'react'
import type { PlannerData } from '../../types/planner'
import type { Subject, Evaluation, Chapter, Notion, RevisionSession, Objective, Settings } from '../../types'

export interface AppData {
  subjects: Subject[]
  evaluations: Evaluation[]
  chapters: Chapter[]
  notions: Notion[]
  revisionSessions: RevisionSession[]
  objectives: Objective[]
  settings: Settings | null
  /** Toujours défini : valeurs par défaut s'il n'y a rien d'enregistré. */
  planner: PlannerData
}

export interface AppDataContextValue {
  /** null tant que le premier chargement n'est pas terminé (ou s'il a échoué, voir `error`). */
  data: AppData | null
  /** Dernière erreur de stockage, null si tout va bien. */
  error: string | null
  refresh: () => Promise<void>
  /**
   * Exécute une écriture puis recharge les données.
   * Renvoie le message d'erreur si l'écriture a échoué, null sinon (les données sont alors rechargées).
   */
  run: (action: () => Promise<unknown>) => Promise<string | null>
}

export const AppDataContext = createContext<AppDataContextValue | null>(null)
