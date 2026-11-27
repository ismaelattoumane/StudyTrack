import { openDB, type DBSchema } from 'idb'
import type { Matiere, MatiereInput, Note, NoteInput, StatistiquesGenerales } from '../types'
import type { Storage } from './storage'
import {
  calculerMoyenne,
  calculerMoyenneGenerale,
  type MatiereAvecMoyenne,
} from './calculations'

interface StudyTrackDB extends DBSchema {
  matieres: {
    key: string
    value: Matiere
    indexes: { 'by-nom': string }
  }
  notes: {
    key: string
    value: Note
    indexes: { 'by-matiere': string }
  }
}

const DB_NAME = 'StudyTrack'
const DB_VERSION = 1

function genererId(): string {
  return crypto.randomUUID()
}

function maintenant(): string {
  return new Date().toISOString()
}

async function getDB(): Promise<IDBPDatabase<StudyTrackDB>> {
  return openDB<StudyTrackDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('matieres')) {
        const matieresStore = db.createObjectStore('matieres', { keyPath: 'id' })
        matieresStore.createIndex('by-nom', 'nom')
      }
      if (!db.objectStoreNames.contains('notes')) {
        const notesStore = db.createObjectStore('notes', { keyPath: 'id' })
        notesStore.createIndex('by-matiere', 'matiereId')
      }
    },
  })
}

export class IndexedDBStorage implements Storage {
  async getMatieres(): Promise<Matiere[]> {
    const db = await getDB()
    return db.getAllFromIndex('matieres', 'by-nom')
  }

  async getMatiere(id: string): Promise<Matiere | null> {
    const db = await getDB()
    return (await db.get('matieres', id)) ?? null
  }

  async createMatiere(data: MatiereInput): Promise<Matiere> {
    const db = await getDB()
    const matiere: Matiere = {
      id: genererId(),
      nom: data.nom.trim(),
      couleur: data.couleur ?? '#3b82f6',
      createdAt: maintenant(),
    }
    await db.put('matieres', matiere)
    return matiere
  }

  async updateMatiere(id: string, data: Partial<MatiereInput>): Promise<Matiere> {
    const db = await getDB()
    const existing = await db.get('matieres', id)
    if (!existing) {
      throw new Error(`Matière introuvable: ${id}`)
    }
    const updated: Matiere = {
      ...existing,
      ...(data.nom !== undefined ? { nom: data.nom.trim() } : {}),
      ...(data.couleur !== undefined ? { couleur: data.couleur } : {}),
    }
    await db.put('matieres', updated)
    return updated
  }

  async deleteMatiere(id: string): Promise<void> {
    const db = await getDB()
    const notes = await db.getAllFromIndex('notes', 'by-matiere', id)
    if (notes.length > 0) {
      throw new Error(
        'Impossible de supprimer une matière qui possède des notes associées'
      )
    }
    await db.delete('matieres', id)
  }

  async getNotes(): Promise<Note[]> {
    const db = await getDB()
    return db.getAll('notes')
  }

  async getNotesByMatiere(matiereId: string): Promise<Note[]> {
    const db = await getDB()
    return db.getAllFromIndex('notes', 'by-matiere', matiereId)
  }

  async createNote(data: NoteInput): Promise<Note> {
    const db = await getDB()
    const matiere = await db.get('matieres', data.matiereId)
    if (!matiere) {
      throw new Error(`Matière introuvable: ${data.matiereId}`)
    }
    const note: Note = {
      id: genererId(),
      matiereId: data.matiereId,
      valeur: data.valeur,
      coefficient: data.coefficient,
      date: data.date,
      createdAt: maintenant(),
    }
    await db.put('notes', note)
    return note
  }

  async updateNote(id: string, data: Partial<NoteInput>): Promise<Note> {
    const db = await getDB()
    const existing = await db.get('notes', id)
    if (!existing) {
      throw new Error(`Note introuvable: ${id}`)
    }
    if (data.matiereId !== undefined) {
      const matiere = await db.get('matieres', data.matiereId)
      if (!matiere) {
        throw new Error(`Matière introuvable: ${data.matiereId}`)
      }
    }
    const updated: Note = {
      ...existing,
      ...(data.matiereId !== undefined ? { matiereId: data.matiereId } : {}),
      ...(data.valeur !== undefined ? { valeur: data.valeur } : {}),
      ...(data.coefficient !== undefined ? { coefficient: data.coefficient } : {}),
      ...(data.date !== undefined ? { date: data.date } : {}),
    }
    await db.put('notes', updated)
    return updated
  }

  async deleteNote(id: string): Promise<void> {
    const db = await getDB()
    await db.delete('notes', id)
  }

  async getStatistiques(): Promise<StatistiquesGenerales> {
    const db = await getDB()
    const matieres = await db.getAllFromIndex('matieres', 'by-nom')
    const notes = await db.getAll('notes')

    const matieresAvecMoyenne: MatiereAvecMoyenne[] = matieres.map((m) => {
      const notesMatiere = notes.filter((n) => n.matiereId === m.id)
      const moyenne = calculerMoyenne(notesMatiere)
      return {
        ...m,
        moyenne,
        nbNotes: notesMatiere.length,
      }
    })

    const moyenneGenerale = calculerMoyenneGenerale(matieresAvecMoyenne)

    return {
      moyenneGenerale,
      nbMatieres: matieres.length,
      nbNotes: notes.length,
      matieres: matieresAvecMoyenne,
    }
  }
}
