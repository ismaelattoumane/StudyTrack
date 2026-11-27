export interface Matiere {
  id: string
  nom: string
  couleur: string
  createdAt: string
}

export interface Note {
  id: string
  matiereId: string
  valeur: number
  coefficient: number
  date: string
  createdAt: string
}

export interface MatiereAvecMoyenne extends Matiere {
  moyenne: number | null
  nbNotes: number
}

export interface StatistiquesGenerales {
  moyenneGenerale: number | null
  nbMatieres: number
  nbNotes: number
  matieres: MatiereAvecMoyenne[]
}
