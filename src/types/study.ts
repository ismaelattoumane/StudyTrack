/** Données d'étude ajoutées au planning (donc sauvegardées et synchronisées avec le reste) : erreurs, examens blancs, fiches. */

export type MistakeCause = 'course' | 'careless' | 'method' | 'time' | 'understanding'

export interface Mistake {
  id: string
  subjectId: string
  chapterId: string | null
  evaluationId: string | null
  /** Ce qui a été raté (énoncé, notion). */
  what: string
  cause: MistakeCause
  /** La bonne méthode / la correction. */
  fix: string
  status: 'open' | 'fixed'
  /** AAAA-MM-JJ. */
  createdAt: string
  reviewedAt: string | null
  /** Boîte de révision espacée (1 à 5). */
  box: number
  /** AAAA-MM-JJ : prochaine révision. */
  due: string
}

export interface MockExam {
  id: string
  subjectId: string
  title: string
  /** AAAA-MM-JJ. */
  date: string
  durationMin: number
  /** null tant que la note n'est pas saisie. */
  score: number | null
  max: number
  note: string | null
}

export interface StoredCard {
  q: string
  a: string
  box?: number
  /** AAAA-MM-JJ. */
  due?: string
}

export interface StoredDeck {
  cards: StoredCard[]
  updatedAt: string
}

export interface StudyData {
  mistakes: Mistake[]
  mocks: MockExam[]
  /** Fiches par chapitre. */
  decks: Record<string, StoredDeck>
}
