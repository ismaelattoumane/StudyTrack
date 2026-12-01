import type { Evaluation, Subject } from '../types'
import type { BacProfile, CcComponent } from '../types/planner'
import { roundTo, subjectAverage } from './calculations'

/**
 * Baccalauréat général, session 2027 (élève entré en terminale à la rentrée 2026).
 * Total : 100 points de coefficient = 60 d'épreuves + 40 de contrôle continu.
 * Coefficients vérifiés (déc. 2026) sur education.gouv.fr (« Comment calculer votre note au baccalauréat »), concordants avec L'Étudiant ;
 * les options facultatives (+2 par année) ne sont pas gérées. Modifiables dans le profil (`coefficientOverrides`).
 */

export type BacGroup = 'anticipated' | 'terminal' | 'cc'
export type BacYear = 'premiere' | 'terminale'

export interface BacLine {
  id: string
  label: string
  coef: number
  group: BacGroup
  /** Contrôle continu : année de la moyenne. */
  year?: BacYear
  /** Contrôle continu : matière rattachable aux matières StudyTrack. */
  component?: CcComponent
}

export const BAC_LINES: BacLine[] = [
  // Épreuves anticipées de première (déjà passées)
  { id: 'frenchWritten', label: 'Français écrit', coef: 5, group: 'anticipated' },
  { id: 'frenchOral', label: 'Français oral', coef: 5, group: 'anticipated' },
  { id: 'maths', label: 'Mathématiques (épreuve anticipée)', coef: 2, group: 'anticipated' },
  // Épreuves terminales (de l'année en cours : exclues du calcul tant qu'elles ne sont pas saisies)
  { id: 'philosophy', label: 'Philosophie', coef: 8, group: 'terminal' },
  { id: 'grandOral', label: 'Grand oral', coef: 8, group: 'terminal' },
  { id: 'spe1', label: 'Spécialité 1', coef: 16, group: 'terminal' },
  { id: 'spe2', label: 'Spécialité 2', coef: 16, group: 'terminal' },
  // Contrôle continu
  { id: 'histoireGeo1', label: 'Histoire-géographie · première', coef: 3, group: 'cc', year: 'premiere', component: 'histoireGeo' },
  { id: 'histoireGeoT', label: 'Histoire-géographie · terminale', coef: 3, group: 'cc', year: 'terminale', component: 'histoireGeo' },
  { id: 'scientific1', label: 'Enseignement scientifique · première', coef: 3, group: 'cc', year: 'premiere', component: 'scientific' },
  { id: 'scientificT', label: 'Enseignement scientifique · terminale', coef: 3, group: 'cc', year: 'terminale', component: 'scientific' },
  { id: 'lva1', label: 'Langue vivante A · première', coef: 3, group: 'cc', year: 'premiere', component: 'lva' },
  { id: 'lvaT', label: 'Langue vivante A · terminale', coef: 3, group: 'cc', year: 'terminale', component: 'lva' },
  { id: 'lvb1', label: 'Langue vivante B · première', coef: 3, group: 'cc', year: 'premiere', component: 'lvb' },
  { id: 'lvbT', label: 'Langue vivante B · terminale', coef: 3, group: 'cc', year: 'terminale', component: 'lvb' },
  { id: 'eps', label: 'EPS · terminale', coef: 6, group: 'cc', year: 'terminale', component: 'eps' },
  { id: 'emc1', label: 'EMC · première', coef: 1, group: 'cc', year: 'premiere', component: 'emc' },
  { id: 'emcT', label: 'EMC · terminale', coef: 1, group: 'cc', year: 'terminale', component: 'emc' },
  { id: 'speAbandoned', label: 'Spécialité abandonnée en fin de première', coef: 8, group: 'cc', year: 'premiere' },
]

export const CC_COMPONENT_LABELS: Record<CcComponent, string> = {
  histoireGeo: 'Histoire-géographie',
  scientific: 'Enseignement scientifique',
  lva: 'Langue vivante A',
  lvb: 'Langue vivante B',
  eps: 'EPS',
  emc: 'EMC',
}

export const TOTAL_COEFFICIENT = 100

export type GradeSource = 'epreuve' | 'saisie' | 'auto' | null

export interface BacLineResult {
  line: BacLine
  coef: number
  grade: number | null
  source: GradeSource
}

export interface MentionInfo {
  /** Libellé de la mention, ou null si moyenne < 10. */
  label: 'Passable' | 'Assez bien' | 'Bien' | 'Très bien' | null
  /** Seuil de la mention (10, 12, 14, 16). */
  threshold: number | null
}

export type NeededStatus = 'acquired' | 'possible' | 'impossible' | 'no_remaining'

export interface MentionTarget {
  label: string
  threshold: number
  /** Moyenne nécessaire sur le reste des coefficients (épreuves terminales) pour atteindre le seuil. */
  neededAverage: number | null
  status: NeededStatus
}

export interface BacResult {
  lines: BacLineResult[]
  /** Somme des coefficients ayant une note. */
  knownCoef: number
  /** Somme coefficient × note des lignes notées. */
  points: number
  /** Moyenne /20 sur ce qui est connu, null s'il n'y a aucune note. */
  average: number | null
  mention: MentionInfo
  /** Coefficients restants pour arriver à 100. */
  remainingCoef: number
  targets: MentionTarget[]
}

export const MENTIONS: { label: string; threshold: number }[] = [
  { label: 'Passable', threshold: 10 },
  { label: 'Assez bien', threshold: 12 },
  { label: 'Bien', threshold: 14 },
  { label: 'Très bien', threshold: 16 },
]

export function emptyBacProfile(): BacProfile {
  return { examGrades: {}, premiereAverages: {}, terminaleOverrides: {}, subjectMapping: {}, coefficientOverrides: {} }
}

export function lineCoefficient(line: BacLine, profile: BacProfile): number {
  const o = profile.coefficientOverrides[line.id]
  return typeof o === 'number' && Number.isFinite(o) && o > 0 ? o : line.coef
}

function validGrade(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 20 ? v : null
}

/**
 * Moyenne automatique de terminale pour une matière de contrôle continu :
 * moyenne (poids égaux) des moyennes des matières StudyTrack rattachées. null si aucune n'a de note.
 */
export function autoTerminaleAverage(
  component: CcComponent,
  profile: BacProfile,
  subjects: Subject[],
  evaluations: Evaluation[]
): number | null {
  const averages: number[] = []
  for (const s of subjects) {
    if (s.isArchived || profile.subjectMapping[s.id] !== component) continue
    const avg = subjectAverage(evaluations.filter((e) => e.subjectId === s.id))
    if (avg !== null) averages.push(avg)
  }
  if (averages.length === 0) return null
  return roundTo(averages.reduce((a, b) => a + b, 0) / averages.length, 10)
}

export function mentionFor(average: number | null): MentionInfo {
  if (average === null) return { label: null, threshold: null }
  let found: MentionInfo = { label: null, threshold: null }
  for (const m of MENTIONS) {
    // tolérance d'arrondi : 11,9999999 ne doit pas rater une mention à 12
    if (average >= m.threshold - 1e-9) found = { label: m.label as MentionInfo['label'], threshold: m.threshold }
  }
  return found
}

/** Résultat du bac à partir de ce qui est connu (épreuves saisies + contrôle continu). */
export function computeBac(profile: BacProfile, subjects: Subject[], evaluations: Evaluation[]): BacResult {
  const lines: BacLineResult[] = BAC_LINES.map((line) => {
    const coef = lineCoefficient(line, profile)
    if (line.group !== 'cc') {
      const g = validGrade(profile.examGrades[line.id])
      return { line, coef, grade: g, source: g === null ? null : 'epreuve' }
    }
    if (line.year === 'premiere') {
      const g = validGrade(profile.premiereAverages[line.id])
      return { line, coef, grade: g, source: g === null ? null : 'saisie' }
    }
    const manual = validGrade(profile.terminaleOverrides[line.id])
    if (manual !== null) return { line, coef, grade: manual, source: 'saisie' }
    const auto = line.component ? validGrade(autoTerminaleAverage(line.component, profile, subjects, evaluations)) : null
    return { line, coef, grade: auto, source: auto === null ? null : 'auto' }
  })

  let points = 0
  let knownCoef = 0
  for (const l of lines) {
    if (l.grade === null) continue
    points += l.coef * l.grade
    knownCoef += l.coef
  }
  const average = knownCoef > 0 ? roundTo(points / knownCoef, 2) : null
  const totalCoef = lines.reduce((a, l) => a + l.coef, 0)
  const remainingCoef = Math.max(0, totalCoef - knownCoef)

  const targets: MentionTarget[] = MENTIONS.map((m) => {
    const needed = totalCoef * m.threshold - points
    if (remainingCoef === 0) {
      return { label: m.label, threshold: m.threshold, neededAverage: null, status: 'no_remaining' as const }
    }
    const avg = needed / remainingCoef
    if (avg <= 0) return { label: m.label, threshold: m.threshold, neededAverage: 0, status: 'acquired' as const }
    if (avg > 20) return { label: m.label, threshold: m.threshold, neededAverage: roundTo(avg, 2), status: 'impossible' as const }
    return { label: m.label, threshold: m.threshold, neededAverage: roundTo(avg, 2), status: 'possible' as const }
  })

  return { lines, knownCoef, points: roundTo(points, 2), average, mention: mentionFor(average), remainingCoef, targets }
}
