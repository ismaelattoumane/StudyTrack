import { describe, it, expect } from 'vitest'
import { buildReportCard, defaultPeriods, periodContaining, sortedPeriods, validatePeriods } from '../services/report'
import type { Evaluation, Period, Subject } from '../types'

const sub = (id: string, over: Partial<Subject> = {}): Subject => ({ id, name: id, category: 'tronc', color: '#38bdf8', targetAverage: null, isArchived: false, createdAt: '', updatedAt: '', ...over })
const ev = (subjectId: string, score: number, date: string, coefficient = 1, maxScore = 20): Evaluation => ({ id: `${subjectId}${date}${score}`, subjectId, title: 't', score, maxScore, coefficient, type: 'DS', date, chapterId: null, comment: null, createdAt: date, updatedAt: date })
const T1: Period = { id: 'p1', name: 'T1', start: '2026-09-01', end: '2026-12-04' }
const T2: Period = { id: 'p2', name: 'T2', start: '2026-12-05', end: '2027-03-12' }

describe('defaultPeriods', () => {
  it('trimestres à partir de l’année scolaire', () => {
    const p = defaultPeriods('2026-2027')
    expect(p.map((x) => x.name)).toEqual(['Trimestre 1', 'Trimestre 2', 'Trimestre 3'])
    expect(p[0]!.start).toBe('2026-09-01')
    expect(p[2]!.end).toBe('2027-07-14')
    expect(validatePeriods(p)).toBeNull()
  })
  it('semestres, et année par défaut si le texte est illisible', () => {
    const p = defaultPeriods('n’importe quoi', 'semestres', 2030)
    expect(p).toHaveLength(2)
    expect(p[0]!.start).toBe('2030-09-01')
    expect(validatePeriods(p)).toBeNull()
  })
})

describe('validatePeriods', () => {
  it('détecte chevauchement, dates inversées, nom vide et liste vide', () => {
    expect(validatePeriods([])).not.toBeNull()
    expect(validatePeriods([{ ...T1, end: '2026-08-01' }])).toContain('fin')
    expect(validatePeriods([T1, { ...T2, start: '2026-12-04' }])).toContain('chevauchent')
    expect(validatePeriods([{ ...T1, name: ' ' }])).not.toBeNull()
    expect(validatePeriods([{ ...T1, start: '01/09/2026' }])).toContain('invalides')
  })
  it('accepte des périodes dans le désordre', () => {
    expect(validatePeriods([T2, T1])).toBeNull()
    expect(sortedPeriods([T2, T1]).map((p) => p.id)).toEqual(['p1', 'p2'])
  })
})

describe('periodContaining', () => {
  it('bornes incluses', () => {
    expect(periodContaining([T1, T2], '2026-12-04')?.id).toBe('p1')
    expect(periodContaining([T1, T2], '2026-12-05')?.id).toBe('p2')
    expect(periodContaining([T1, T2], '2025-01-01')).toBeNull()
  })
})

describe('buildReportCard', () => {
  const subjects = [sub('maths', { targetAverage: 15 }), sub('histoire'), sub('vide'), sub('old', { isArchived: true })]
  const evals = [
    ev('maths', 10, '2026-10-01'), ev('maths', 14, '2026-11-01'),
    ev('maths', 16, '2026-12-10'), ev('maths', 18, '2027-01-10'),
    ev('histoire', 8, '2026-10-05'), ev('histoire', 12, '2026-12-20'),
    ev('old', 20, '2026-10-05'),
    ev('maths', 0, '2026-10-02', 0), // coefficient 0 : invalide, ignorée
  ]

  it('moyennes par matière, évolution et objectif', () => {
    const r = buildReportCard(subjects, evals, T2, T1, 'simple')
    const maths = r.rows.find((x) => x.subjectId === 'maths')!
    expect(maths.average).toBe(17)
    expect(maths.previous).toBe(12)
    expect(maths.delta).toBe(5)
    expect(maths.evaluationCount).toBe(2)
    expect(maths.gapToTarget).toBe(2)
    const hist = r.rows.find((x) => x.subjectId === 'histoire')!
    expect(hist.average).toBe(12)
    expect(hist.delta).toBe(4)
  })

  it('matière sans note : valeurs nulles ; archivée exclue', () => {
    const r = buildReportCard(subjects, evals, T2, T1, 'simple')
    const vide = r.rows.find((x) => x.subjectId === 'vide')!
    expect(vide.average).toBeNull()
    expect(vide.delta).toBeNull()
    expect(vide.evaluationCount).toBe(0)
    expect(r.rows.some((x) => x.subjectId === 'old')).toBe(false)
  })

  it('moyenne générale et comparaison avec la période précédente', () => {
    const r = buildReportCard(subjects, evals, T2, T1, 'simple')
    expect(r.general.average).toBe(14.5) // (17 + 12) / 2
    expect(r.general.previous).toBe(10) // (12 + 8) / 2
    expect(r.general.delta).toBe(4.5)
    expect(r.evaluationCount).toBe(3)
  })

  it('meilleure et plus faible matière', () => {
    const r = buildReportCard(subjects, evals, T2, T1, 'simple')
    expect(r.best?.subjectId).toBe('maths')
    expect(r.worst?.subjectId).toBe('histoire')
  })

  it('pas de « plus faible » quand une seule matière est notée', () => {
    const r = buildReportCard([sub('maths')], [ev('maths', 12, '2026-10-01')], T1, null, 'simple')
    expect(r.best?.subjectId).toBe('maths')
    expect(r.worst).toBeNull()
  })

  it('sans période précédente : pas d’évolution', () => {
    const r = buildReportCard(subjects, evals, T1, null, 'simple')
    expect(r.general.previous).toBeNull()
    expect(r.general.delta).toBeNull()
    expect(r.rows.every((x) => x.delta === null)).toBe(true)
  })

  it('période sans aucune note : tout est vide', () => {
    const r = buildReportCard(subjects, evals, { id: 'z', name: 'Z', start: '2030-01-01', end: '2030-02-01' }, null, 'simple')
    expect(r.general.average).toBeNull()
    expect(r.best).toBeNull()
    expect(r.evaluationCount).toBe(0)
  })

  it('mode pondéré avec coefficients de matière', () => {
    const r = buildReportCard(subjects, evals, T2, T1, 'weighted', { maths: 3, histoire: 1 })
    expect(r.general.average).toBe(15.75) // (17*3 + 12*1) / 4
  })

  it('ramène les notes à 20 et inclut les bornes de la période', () => {
    const r = buildReportCard([sub('a')], [ev('a', 5, '2026-09-01', 1, 10), ev('a', 5, '2026-12-04', 1, 10)], T1, null, 'simple')
    expect(r.rows[0]!.average).toBe(10)
    expect(r.rows[0]!.evaluationCount).toBe(2)
  })
})
