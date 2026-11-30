import type { SubjectCategory, EvaluationType, ChapterStatus, MasteryLevel, ObjectiveType, Objective } from '../types'

export type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'accent'

export const CATEGORY_LABELS: Record<SubjectCategory, string> = {
  specialite: 'Spécialité',
  tronc: 'Tronc commun',
  option: 'Option',
  autre: 'Autre',
}

export const EVALUATION_TYPE_LABELS: Record<EvaluationType, string> = {
  DS: 'DS',
  DM: 'DM',
  oral: 'Oral',
  interrogation: 'Interrogation',
  projet: 'Projet',
}

export const CHAPTER_STATUS_LABELS: Record<ChapterStatus, string> = {
  not_started: 'Non commencé',
  in_progress: 'En cours',
  done: 'Terminé',
  to_review: 'À revoir',
  mastered: 'Maîtrisé',
}

export const CHAPTER_STATUS_VARIANTS: Record<ChapterStatus, BadgeVariant> = {
  not_started: 'default',
  in_progress: 'accent',
  done: 'success',
  to_review: 'warning',
  mastered: 'success',
}

export const MASTERY_LABELS: Record<MasteryLevel, string> = {
  not_studied: 'Non étudiée',
  discovered: 'Découverte',
  learning: "En cours d'apprentissage",
  acquired: 'Acquise',
  mastered: 'Maîtrisée',
}

export const MASTERY_VARIANTS: Record<MasteryLevel, BadgeVariant> = {
  not_studied: 'default',
  discovered: 'warning',
  learning: 'accent',
  acquired: 'success',
  mastered: 'success',
}

export const OBJECTIVE_TYPE_LABELS: Record<ObjectiveType, string> = {
  general_average: 'Moyenne générale',
  subject_average: "Moyenne d'une matière",
  chapter_mastery: 'Chapitres maîtrisés',
  progression: 'Progression des chapitres',
}

/** Unité de la valeur cible : moyennes sur 20, maîtrise et progression en pourcentage. */
export const OBJECTIVE_UNITS: Record<ObjectiveType, string> = {
  general_average: '/ 20',
  subject_average: '/ 20',
  chapter_mastery: '%',
  progression: '%',
}

export const OBJECTIVE_STATUS_LABELS: Record<Objective['status'], string> = {
  active: 'Actif',
  done: 'Atteint',
  cancelled: 'Abandonné',
}

export function optionsOf<T extends string>(labels: Record<T, string>): { value: T; label: string }[] {
  return (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }))
}

/** Index 1 = lundi … 7 = dimanche (index 0 inutilisé). */
export const WEEKDAY_LABELS = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

export const PLAN_STATUS_LABELS = { proposed: 'Proposée', accepted: 'Acceptée', done: 'Faite' } as const
