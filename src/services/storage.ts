import type { Matiere, MatiereInput, Note, NoteInput, StatistiquesGenerales } from '../types'

export interface Storage {
  getMatieres(): Promise<Matiere[]>
  getMatiere(id: string): Promise<Matiere | null>
  createMatiere(data: MatiereInput): Promise<Matiere>
  updateMatiere(id: string, data: Partial<MatiereInput>): Promise<Matiere>
  deleteMatiere(id: string): Promise<void>

  getNotes(): Promise<Note[]>
  getNotesByMatiere(matiereId: string): Promise<Note[]>
  createNote(data: NoteInput): Promise<Note>
  updateNote(id: string, data: Partial<NoteInput>): Promise<Note>
  deleteNote(id: string): Promise<void>

  getStatistiques(): Promise<StatistiquesGenerales>
}
