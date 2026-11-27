import type { MatiereAvecMoyenne, Note } from '../types'

export function calculerMoyenne(notes: Note[]): number | null {
  if (notes.length === 0) return null
  const total = notes.reduce((sum, n) => sum + n.valeur * n.coefficient, 0)
  const totalCoeff = notes.reduce((sum, n) => sum + n.coefficient, 0)
  if (totalCoeff === 0) return null
  return total / totalCoeff
}

export function calculerMoyenneGenerale(
  matieres: MatiereAvecMoyenne[]
): number | null {
  const matieresAvecNotes = matieres.filter((m) => m.moyenne !== null)
  if (matieresAvecNotes.length === 0) return null
  const total = matieresAvecNotes.reduce((sum, m) => sum + m.moyenne!, 0)
  return total / matieresAvecNotes.length
}

export function calculerMoyenneParMatiere(
  matieres: MatiereAvecMoyenne[]
): Record<string, number | null> {
  const result: Record<string, number | null> = {}
  for (const m of matieres) {
    result[m.id] = m.moyenne
  }
  return result
}

export function calculerNbNotes(matieres: MatiereAvecMoyenne[]): number {
  return matieres.reduce((sum, m) => sum + m.nbNotes, 0)
}

export function calculerNbMatieres(matieres: MatiereAvecMoyenne[]): number {
  return matieres.length
}

export function calculerNbMatieresAvecNotes(
  matieres: MatiereAvecMoyenne[]
): number {
  return matieres.filter((m) => m.nbNotes > 0).length
}
