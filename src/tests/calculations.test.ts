import { describe, it, expect } from 'vitest'
import {
  normalizeScore,
  validEvaluations,
  subjectAverage,
  subjectAverages,
  generalAverage,
  ranking,
  requiredScore,
  projectedAverage,
  chapterProgress,
  progressPercent,
  masteredPercent,
  notionMastery,
  revisionPriority,
  observedDifficulty,
  totalRevisionMinutes,
  gapToTarget,
  subjectsFarthestFromTarget,
  prioritySubjects,
  averageEvolution,
  scoresByDate,
  generalAverageEvolution,
  averageForPeriod,
  comparePeriods,
  generalAverageForPeriod,
  compareGeneralPeriods,
  scoreDistribution,
  notionsToReview,
  acquiredNotions,
  daysBetween,
  objectiveStatus,
  subjectTrends,
  almostEqual,
  roundTo,
} from '../services/calculations'
import type { Evaluation, Chapter, Notion, RevisionSession, Subject, Objective } from '../types'

let counter = 0
function ev(p: { score: number | null; maxScore?: number; coefficient?: number; date?: string; subjectId?: string }): Evaluation {
  counter++
  return {
    id: `e${counter}`,
    subjectId: p.subjectId ?? 's',
    title: `eval ${counter}`,
    score: p.score,
    maxScore: p.maxScore ?? 20,
    coefficient: p.coefficient ?? 1,
    type: 'DS',
    date: p.date ?? '2026-01-01',
    chapterId: null,
    comment: null,
    createdAt: '',
    updatedAt: '',
  }
}

function chapter(status: Chapter['status'], subjectId = 's'): Chapter {
  counter++
  return { id: `c${counter}`, subjectId, title: 'c', description: null, status, startDate: null, endDate: null, createdAt: '', updatedAt: '' }
}

function notion(masteryLevel: Notion['masteryLevel'], lastReviewedAt: string | null = null): Notion {
  counter++
  return { id: `n${counter}`, chapterId: 'c', title: 'n', description: null, masteryLevel, lastReviewedAt, comment: null }
}

function subject(id: string, extra: Partial<Subject> = {}): Subject {
  return { id, name: id, category: 'tronc', color: '#38BDF8', targetAverage: null, isArchived: false, createdAt: '', updatedAt: '', ...extra }
}

function session(masteryBefore: RevisionSession['masteryBefore'], masteryAfter: RevisionSession['masteryAfter']): RevisionSession {
  counter++
  return { id: `r${counter}`, subjectId: 's', chapterId: null, date: '2026-01-01', duration: 30, comment: null, masteryBefore, masteryAfter }
}

// Jeu de référence du cahier : A = 12/20 coef 1, B = 14/20 coef 2
const A = () => ev({ score: 12, coefficient: 1 })
const B = () => ev({ score: 14, coefficient: 2 })

describe('normalizeScore', () => {
  it('note sur 20 inchangée', () => expect(normalizeScore(12, 20)).toBe(12))
  it('15/30 -> 10', () => expect(normalizeScore(15, 30)).toBe(10))
  it('10/10 -> 20', () => expect(normalizeScore(10, 10)).toBe(20))
  it('15/40 -> 7.5', () => expect(normalizeScore(15, 40)).toBe(7.5))
  it('barème nul ou négatif -> null, sans exception', () => {
    expect(normalizeScore(10, 0)).toBeNull()
    expect(normalizeScore(10, -5)).toBeNull()
  })
  it('valeurs non finies -> null', () => {
    expect(normalizeScore(NaN, 20)).toBeNull()
    expect(normalizeScore(10, Infinity)).toBeNull()
  })
})

describe('validEvaluations', () => {
  it('garde seulement note >= 0, barème > 0, coefficient > 0', () => {
    const list = [
      ev({ score: 10 }),
      ev({ score: null }),
      ev({ score: 10, maxScore: 0 }),
      ev({ score: 10, coefficient: 0 }),
      ev({ score: 10, coefficient: -1 }),
      ev({ score: -3 }),
      ev({ score: 0 }),
    ]
    expect(validEvaluations(list)).toHaveLength(2)
  })
})

describe('subjectAverage', () => {
  it('A + B -> 13,3333', () => expect(subjectAverage([A(), B()])).toBeCloseTo(40 / 3, 10))
  it('A + B + C(10/10, coef 1) -> 15', () => {
    expect(subjectAverage([A(), B(), ev({ score: 10, maxScore: 10, coefficient: 1 })])).toBeCloseTo(15, 10)
  })
  it('note sur 40 : 30/40 coef 1 + 10/20 coef 1 -> 12,5', () => {
    expect(subjectAverage([ev({ score: 30, maxScore: 40 }), ev({ score: 10 })])).toBeCloseTo(12.5, 10)
  })
  it('matière sans évaluation -> null', () => expect(subjectAverage([])).toBeNull())
  it('évaluation sans note ignorée -> null si seule', () => expect(subjectAverage([ev({ score: null })])).toBeNull())
  it('évaluation sans note mélangée : la moyenne ne bouge pas', () => {
    expect(subjectAverage([A(), B(), ev({ score: null, coefficient: 5 })])).toBeCloseTo(40 / 3, 10)
  })
  it('barème 0 : ignorée, aucune exception', () => {
    expect(() => subjectAverage([A(), ev({ score: 10, maxScore: 0 })])).not.toThrow()
    expect(subjectAverage([A(), ev({ score: 10, maxScore: 0 })])).toBe(12)
  })
  it('coefficient invalide (0 ou négatif) ignoré', () => {
    expect(subjectAverage([A(), ev({ score: 20, coefficient: 0 }), ev({ score: 20, coefficient: -2 })])).toBe(12)
  })
  it('une note de 0 est comptée (A + B + D(0/20, coef 1) -> 10)', () => {
    expect(subjectAverage([A(), B(), ev({ score: 0 })])).toBeCloseTo(10, 10)
  })
  it('seule une note de 0 donne une moyenne de 0, pas null', () => expect(subjectAverage([ev({ score: 0 })])).toBe(0))
})

describe('generalAverage', () => {
  const avgs = [
    { subjectId: 'a', average: 10 },
    { subjectId: 'b', average: 14 },
  ]
  it('simple', () => expect(generalAverage(avgs, 'simple')).toBe(12))
  it('simple : ignore les matières sans moyenne', () => {
    expect(generalAverage([...avgs, { subjectId: 'c', average: null }], 'simple')).toBe(12)
  })
  it('pondérée', () => expect(generalAverage(avgs, 'weighted', { a: 1, b: 3 })).toBeCloseTo(13, 10))
  it('pondérée : matière sans coefficient = poids 1 (elle ne disparaît pas)', () => {
    expect(generalAverage(avgs, 'weighted', { a: 3 })).toBeCloseTo((30 + 14) / 4, 10)
    expect(generalAverage(avgs, 'weighted')).toBe(12)
  })
  it('pondérée : coefficient explicite 0 ou négatif exclut la matière', () => {
    expect(generalAverage(avgs, 'weighted', { a: 0, b: 2 })).toBe(14)
    expect(generalAverage(avgs, 'weighted', { a: -1, b: 2 })).toBe(14)
  })
  it('pondérée : tous exclus -> null', () => expect(generalAverage(avgs, 'weighted', { a: 0, b: 0 })).toBeNull())
  it('aucune moyenne -> null', () => {
    expect(generalAverage([{ subjectId: 'a', average: null }], 'simple')).toBeNull()
    expect(generalAverage([], 'weighted')).toBeNull()
  })
})

describe('subjectAverages', () => {
  it('exclut les matières archivées par défaut', () => {
    const subjects = [subject('m'), subject('p', { isArchived: true })]
    const evals = [ev({ score: 10, subjectId: 'm' }), ev({ score: 18, subjectId: 'p' })]
    expect(subjectAverages(subjects, evals).map((s) => s.subjectId)).toEqual(['m'])
    expect(subjectAverages(subjects, evals, { includeArchived: true })).toHaveLength(2)
  })
  it('calcule la moyenne de chaque matière séparément', () => {
    const subjects = [subject('m'), subject('p')]
    const evals = [ev({ score: 10, subjectId: 'm' }), ev({ score: 18, subjectId: 'p' }), ev({ score: 14, subjectId: 'p' })]
    const r = subjectAverages(subjects, evals)
    expect(r[0].average).toBe(10)
    expect(r[1].average).toBe(16)
  })
})

describe('ranking', () => {
  it('tri décroissant avec égalités (1, 1, 3) et exclusion des matières sans note', () => {
    const r = ranking([
      { subjectId: 'a', name: 'A', average: 12 },
      { subjectId: 'b', name: 'B', average: 12 },
      { subjectId: 'c', name: 'C', average: 8 },
      { subjectId: 'd', name: 'D', average: null },
    ])
    expect(r.map((x) => x.rank)).toEqual([1, 1, 3])
    expect(r).toHaveLength(3)
  })
  it('classe du plus haut au plus bas', () => {
    const r = ranking([
      { subjectId: 'a', name: 'A', average: 8 },
      { subjectId: 'b', name: 'B', average: 16 },
    ])
    expect(r.map((x) => x.name)).toEqual(['B', 'A'])
  })
  it('filtre par catégorie', () => {
    const r = ranking(
      [
        { subjectId: 'a', name: 'A', average: 12, category: 'tronc' },
        { subjectId: 'b', name: 'B', average: 14, category: 'option' },
      ],
      'option'
    )
    expect(r).toHaveLength(1)
    expect(r[0].name).toBe('B')
  })
  it('moyennes égales mais calculées différemment : même rang', () => {
    const r = ranking([
      { subjectId: 'a', name: 'A', average: 40 / 3 },
      { subjectId: 'b', name: 'B', average: 13.3333333333 },
    ])
    expect(r.map((x) => x.rank)).toEqual([1, 1])
  })
})

describe('requiredScore', () => {
  it('cible 15, coef 2 sur A + B -> 17,5', () => {
    const r = requiredScore([A(), B()], 15, 2)
    expect(r.status).toBe('possible')
    expect(r.score).toBeCloseTo(17.5, 10)
  })
  it('cible 19 -> impossible (27,5 requis), sans note proposée', () => {
    const r = requiredScore([A(), B()], 19, 2)
    expect(r.status).toBe('impossible')
    expect(r.score).toBeNull()
  })
  it('cible 5 -> déjà atteinte, score 0', () => {
    const r = requiredScore([A(), B()], 5, 2)
    expect(r.status).toBe('reached')
    expect(r.score).toBe(0)
  })
  it('barème du prochain devoir : cible 15 sur /40 -> 35', () => {
    const r = requiredScore([A(), B()], 15, 2, 40)
    expect(r.status).toBe('possible')
    expect(r.score).toBeCloseTo(35, 10)
  })
  it('borne exacte : il faut exactement 20 -> possible (pas impossible)', () => {
    const r = requiredScore([ev({ score: 10 })], 15, 1)
    expect(r.status).toBe('possible')
    expect(r.score).toBeCloseTo(20, 10)
  })
  it('aucune évaluation -> no_data', () => expect(requiredScore([], 15, 1).status).toBe('no_data'))
  it('seulement des évaluations sans note -> no_data', () => expect(requiredScore([ev({ score: null })], 15, 1).status).toBe('no_data'))
  it('coefficient invalide -> invalid', () => {
    expect(requiredScore([A()], 15, 0).status).toBe('invalid')
    expect(requiredScore([A()], 15, -1).status).toBe('invalid')
  })
  it('objectif hors de 0-20 ou NaN -> invalid', () => {
    expect(requiredScore([A()], 25, 1).status).toBe('invalid')
    expect(requiredScore([A()], -1, 1).status).toBe('invalid')
    expect(requiredScore([A()], NaN, 1).status).toBe('invalid')
  })
  it('barème du prochain devoir <= 0 -> invalid', () => expect(requiredScore([A()], 15, 1, 0).status).toBe('invalid'))
})

describe('projectedAverage', () => {
  it('A + B puis 16 coef 2 -> 14,4', () => expect(projectedAverage([A(), B()], 16, 2)).toBeCloseTo(14.4, 10))
  it('barème différent : 8/10 coef 1 sur une note de 10/20 -> 13', () => {
    expect(projectedAverage([ev({ score: 10 })], 8, 1, 10)).toBeCloseTo(13, 10)
  })
  it('sans évaluation précédente, la projection est la note elle-même', () => {
    expect(projectedAverage([], 16, 1)).toBe(16)
  })
  it('barème 0 -> null', () => expect(projectedAverage([A()], 10, 1, 0)).toBeNull())
  it('coefficient <= 0 -> null', () => expect(projectedAverage([A()], 10, 0)).toBeNull())
  it('note négative ou NaN -> null', () => {
    expect(projectedAverage([A()], -1, 1)).toBeNull()
    expect(projectedAverage([A()], NaN, 1)).toBeNull()
  })
})

describe('chapterProgress', () => {
  const list = [chapter('not_started'), chapter('in_progress'), chapter('to_review'), chapter('done'), chapter('mastered')]
  it('les catégories exclusives s’additionnent au total', () => {
    const p = chapterProgress(list)
    expect(p.notStarted + p.inProgress + p.toReview + p.done + p.mastered).toBe(p.total)
    expect(p.total).toBe(5)
  })
  it('started = total - notStarted ; finished = done + mastered', () => {
    const p = chapterProgress(list)
    expect(p.started).toBe(4)
    expect(p.finished).toBe(2)
  })
  it('un chapitre maîtrisé n’est pas compté « terminé non maîtrisé »', () => {
    const p = chapterProgress([chapter('mastered')])
    expect(p.done).toBe(0)
    expect(p.mastered).toBe(1)
    expect(p.finished).toBe(1)
  })
  it('progressPercent : 4 chapitres dont 1 terminé et 1 maîtrisé -> 50', () => {
    expect(progressPercent([chapter('done'), chapter('mastered'), chapter('in_progress'), chapter('not_started')])).toBe(50)
  })
  it('progressPercent et masteredPercent sans chapitre -> null', () => {
    expect(progressPercent([])).toBeNull()
    expect(masteredPercent([])).toBeNull()
  })
  it('masteredPercent : 1 chapitre maîtrisé sur 4 -> 25', () => {
    expect(masteredPercent([chapter('mastered'), chapter('done'), chapter('in_progress'), chapter('not_started')])).toBe(25)
  })
})

describe('notionMastery', () => {
  it('compte par niveau', () => {
    const m = notionMastery([notion('mastered'), notion('not_studied'), notion('mastered')])
    expect(m.byLevel.mastered).toBe(2)
    expect(m.byLevel.not_studied).toBe(1)
    expect(m.total).toBe(3)
  })
})

describe('revisionPriority', () => {
  it('jamais révisé (null) > révisé hier', () => {
    const never = revisionPriority({ masteryLevel: 'learning', daysSinceReview: null, difficulty: 0 })
    const yesterday = revisionPriority({ masteryLevel: 'learning', daysSinceReview: 1, difficulty: 0 })
    expect(never).toBeGreaterThan(yesterday)
  })
  it('jours négatifs (date future) ne baissent pas la priorité sous « aujourd’hui »', () => {
    const future = revisionPriority({ masteryLevel: 'learning', daysSinceReview: -10, difficulty: 0 })
    const today = revisionPriority({ masteryLevel: 'learning', daysSinceReview: 0, difficulty: 0 })
    expect(future).toBe(today)
  })
  it('moins maîtrisé = plus prioritaire', () => {
    const low = revisionPriority({ masteryLevel: 'not_studied', daysSinceReview: 10, difficulty: 2 })
    const high = revisionPriority({ masteryLevel: 'mastered', daysSinceReview: 10, difficulty: 2 })
    expect(low).toBeGreaterThan(high)
  })
  it('toujours entre 0 et 100', () => {
    const max = revisionPriority({ masteryLevel: 'not_studied', daysSinceReview: 999, difficulty: 99 })
    const min = revisionPriority({ masteryLevel: 'mastered', daysSinceReview: 0, difficulty: -5 })
    expect(max).toBe(100)
    expect(min).toBeGreaterThanOrEqual(0)
    expect(min).toBeLessThan(max)
  })
  it('difficulté NaN traitée comme 0', () => {
    expect(revisionPriority({ masteryLevel: 'learning', daysSinceReview: 5, difficulty: NaN })).toBe(
      revisionPriority({ masteryLevel: 'learning', daysSinceReview: 5, difficulty: 0 })
    )
  })
})

describe('observedDifficulty', () => {
  it('aucune séance -> 0', () => expect(observedDifficulty([])).toBe(0))
  it('séances sans niveaux renseignés -> 0', () => expect(observedDifficulty([session(null, null)])).toBe(0))
  it('recul de niveau -> 5', () => expect(observedDifficulty([session('acquired', 'learning')])).toBe(5))
  it('aucun progrès -> 3', () => expect(observedDifficulty([session('learning', 'learning')])).toBe(3))
  it('gain d’un niveau -> 1', () => expect(observedDifficulty([session('learning', 'acquired')])).toBe(1))
  it('gain de 2 niveaux -> 0', () => expect(observedDifficulty([session('discovered', 'acquired')])).toBe(0))
  it('déjà maîtrisé et maintenu -> 0', () => expect(observedDifficulty([session('mastered', 'mastered')])).toBe(0))
  it('moyenne de plusieurs séances, reste dans 0-5', () => {
    const d = observedDifficulty([session('learning', 'learning'), session('acquired', 'learning')])
    expect(d).toBe(4)
    expect(d).toBeLessThanOrEqual(5)
  })
})

describe('totalRevisionMinutes', () => {
  it('additionne les durées, les séances sans durée comptent pour 0', () => {
    const a = session(null, null)
    const b = { ...session(null, null), duration: 20 }
    const c = { ...session(null, null), duration: null }
    expect(totalRevisionMinutes([a, b, c])).toBe(50)
    expect(totalRevisionMinutes([])).toBe(0)
  })
})

describe('gapToTarget / subjectsFarthestFromTarget / prioritySubjects', () => {
  it('gapToTarget : objectif - moyenne', () => expect(gapToTarget(12, 15)).toBe(3))
  it('gapToTarget : null si moyenne ou objectif absents', () => {
    expect(gapToTarget(null, 15)).toBeNull()
    expect(gapToTarget(12, null)).toBeNull()
  })
  const items = [
    { name: 'A', average: 14, targetAverage: 15 },
    { name: 'B', average: 8, targetAverage: 14 },
    { name: 'C', average: null, targetAverage: 12 },
    { name: 'D', average: 12, targetAverage: null },
    { name: 'E', average: 16, targetAverage: 15 },
  ]
  it('trie de la plus éloignée à la plus proche, exclut les cas sans donnée', () => {
    const r = subjectsFarthestFromTarget(items)
    expect(r.map((x) => x.name)).toEqual(['B', 'A', 'E'])
    expect(r[0].gap).toBe(6)
    expect(r[2].gap).toBe(-1)
  })
  it('prioritySubjects : seulement celles sous leur objectif', () => {
    expect(prioritySubjects(items).map((x) => x.name)).toEqual(['B', 'A'])
  })
})

describe('averageEvolution', () => {
  it('moyenne cumulée dans l’ordre chronologique même si fournie dans le désordre', () => {
    const b = ev({ score: 14, coefficient: 2, date: '2026-02-01' })
    const a = ev({ score: 12, coefficient: 1, date: '2026-01-01' })
    const r = averageEvolution([b, a])
    expect(r.map((x) => x.date)).toEqual(['2026-01-01', '2026-02-01'])
    expect(r[0].average).toBe(12)
    expect(r[1].average).toBeCloseTo(40 / 3, 10)
  })
  it('un seul point par date', () => {
    const r = averageEvolution([ev({ score: 10, date: '2026-01-01' }), ev({ score: 14, date: '2026-01-01' })])
    expect(r).toHaveLength(1)
    expect(r[0].average).toBe(12)
  })
  it('ignore les évaluations sans note ou invalides', () => {
    const r = averageEvolution([ev({ score: null, date: '2026-01-01' }), ev({ score: 10, maxScore: 0, date: '2026-01-02' })])
    expect(r).toEqual([])
  })
})

describe('scoresByDate', () => {
  it('note normalisée sur 20, triée par date, moyenne simple des notes d’un même jour', () => {
    const r = scoresByDate([
      ev({ score: 15, maxScore: 30, date: '2026-02-01' }),
      ev({ score: 10, date: '2026-01-01' }),
      ev({ score: 14, date: '2026-01-01', coefficient: 5 }),
    ])
    expect(r).toEqual([
      { date: '2026-01-01', average: 12 },
      { date: '2026-02-01', average: 10 },
    ])
  })
  it('ignore les évaluations sans note', () => expect(scoresByDate([ev({ score: null })])).toEqual([]))
})

describe('generalAverageEvolution', () => {
  const evals = [
    ev({ score: 10, subjectId: 'm', date: '2026-01-01' }),
    ev({ score: 16, subjectId: 'p', date: '2026-02-01' }),
    ev({ score: 14, subjectId: 'm', date: '2026-03-01' }),
  ]
  it('moyenne générale simple cumulée par date', () => {
    const r = generalAverageEvolution(['m', 'p'], evals, 'simple')
    expect(r.map((x) => x.date)).toEqual(['2026-01-01', '2026-02-01', '2026-03-01'])
    expect(r[0].average).toBe(10)
    expect(r[1].average).toBe(13)
    expect(r[2].average).toBe(14)
  })
  it('moyenne pondérée', () => {
    const r = generalAverageEvolution(['m', 'p'], evals, 'weighted', { m: 1, p: 3 })
    expect(r[1].average).toBeCloseTo((10 + 48) / 4, 10)
  })
  it('ignore les matières hors liste (archivées par exemple)', () => {
    const r = generalAverageEvolution(['m'], evals, 'simple')
    expect(r).toHaveLength(2)
  })
  it('sans note -> liste vide', () => expect(generalAverageEvolution(['m'], [], 'simple')).toEqual([]))
})

describe('averageForPeriod / comparePeriods', () => {
  const evals = [
    ev({ score: 10, date: '2026-01-10' }),
    ev({ score: 14, date: '2026-02-10' }),
    ev({ score: 18, date: '2026-03-10' }),
  ]
  it('bornes incluses', () => expect(averageForPeriod(evals, '2026-01-10', '2026-02-10')).toBe(12))
  it('période vide -> null', () => expect(averageForPeriod(evals, '2025-01-01', '2025-12-31')).toBeNull())
  it('comparePeriods : delta = b - a', () => {
    const r = comparePeriods(evals, { from: '2026-01-01', to: '2026-01-31' }, { from: '2026-03-01', to: '2026-03-31' })
    expect(r.a).toBe(10)
    expect(r.b).toBe(18)
    expect(r.delta).toBe(8)
  })
  it('comparePeriods : delta null si une période est vide', () => {
    const r = comparePeriods(evals, { from: '2025-01-01', to: '2025-01-31' }, { from: '2026-03-01', to: '2026-03-31' })
    expect(r.delta).toBeNull()
  })
})

describe('generalAverageForPeriod / compareGeneralPeriods', () => {
  const evals = [
    ev({ score: 10, subjectId: 'm', date: '2026-01-10' }),
    ev({ score: 16, subjectId: 'p', date: '2026-01-20' }),
    ev({ score: 14, subjectId: 'm', date: '2026-03-10' }),
    ev({ score: 18, subjectId: 'p', date: '2026-03-20' }),
  ]
  it('moyenne générale simple sur une période', () => {
    expect(generalAverageForPeriod(['m', 'p'], evals, '2026-01-01', '2026-01-31', 'simple')).toBe(13)
  })
  it('une matière sans note sur la période est ignorée', () => {
    expect(generalAverageForPeriod(['m', 'p'], evals.slice(0, 1), '2026-01-01', '2026-01-31', 'simple')).toBe(10)
  })
  it('période sans note -> null', () => {
    expect(generalAverageForPeriod(['m', 'p'], evals, '2025-01-01', '2025-12-31', 'simple')).toBeNull()
  })
  it('compareGeneralPeriods : delta = B - A', () => {
    const r = compareGeneralPeriods(['m', 'p'], evals, { from: '2026-01-01', to: '2026-01-31' }, { from: '2026-03-01', to: '2026-03-31' }, 'simple')
    expect(r.a).toBe(13)
    expect(r.b).toBe(16)
    expect(r.delta).toBe(3)
  })
  it('mode pondéré avec coefficients', () => {
    expect(generalAverageForPeriod(['m', 'p'], evals, '2026-01-01', '2026-01-31', 'weighted', { m: 1, p: 3 })).toBe(14.5)
  })
})

describe('scoreDistribution', () => {
  it('répartit en 5 tranches de 4 points', () => {
    const r = scoreDistribution([ev({ score: 2 }), ev({ score: 4 }), ev({ score: 11 }), ev({ score: 20 }), ev({ score: 18 })])
    expect(r).toHaveLength(5)
    expect(r.map((b) => b.count)).toEqual([1, 1, 1, 0, 2])
  })
  it('tient compte du barème : 15/30 = 10/20 -> tranche 8–12', () => {
    const r = scoreDistribution([ev({ score: 15, maxScore: 30 })])
    expect(r[2].count).toBe(1)
  })
  it('note supérieure au barème : dans la dernière tranche', () => {
    expect(scoreDistribution([ev({ score: 22 })])[4].count).toBe(1)
  })
  it('ignore les évaluations sans note', () => {
    expect(scoreDistribution([ev({ score: null })]).every((b) => b.count === 0)).toBe(true)
  })
})

describe('notionsToReview / acquiredNotions', () => {
  const ref = '2026-03-01T00:00:00.000Z'
  it('revue il y a 40 jours avec seuil 30 -> incluse', () => {
    expect(notionsToReview([notion('learning', '2026-01-20T00:00:00.000Z')], ref, 30)).toHaveLength(1)
  })
  it('revue il y a 5 jours -> exclue', () => {
    expect(notionsToReview([notion('learning', '2026-02-24T00:00:00.000Z')], ref, 30)).toHaveLength(0)
  })
  it('étudiée mais jamais révisée -> incluse', () => {
    expect(notionsToReview([notion('discovered', null)], ref, 30)).toHaveLength(1)
  })
  it('jamais étudiée -> exclue (on ne « revoit » pas ce qu’on n’a pas vu)', () => {
    expect(notionsToReview([notion('not_studied', null)], ref, 30)).toHaveLength(0)
  })
  it('date invalide -> traitée comme jamais révisée', () => {
    expect(notionsToReview([notion('learning', 'pas-une-date')], ref, 30)).toHaveLength(1)
  })
  it('acquiredNotions : acquise ou maîtrisée', () => {
    const r = acquiredNotions([notion('acquired'), notion('mastered'), notion('learning'), notion('not_studied')])
    expect(r).toHaveLength(2)
  })
})

describe('daysBetween', () => {
  it('compte les jours entiers', () => expect(daysBetween('2026-01-01T00:00:00.000Z', '2026-01-11T00:00:00.000Z')).toBe(10))
  it('null si absent ou invalide', () => {
    expect(daysBetween(null, '2026-01-11')).toBeNull()
    expect(daysBetween('nope', '2026-01-11')).toBeNull()
  })
})

describe('objectiveStatus', () => {
  const subjects = [subject('m'), subject('p')]
  const evaluations = [ev({ score: 10, subjectId: 'm' }), ev({ score: 16, subjectId: 'p' })]
  const chapters = [chapter('mastered', 'm'), chapter('in_progress', 'm'), chapter('done', 'p'), chapter('not_started', 'p')]
  const ctx = { subjects, evaluations, chapters, mode: 'simple' as const }
  function obj(type: Objective['type'], targetValue: number, subjectId: string | null = null): Objective {
    return { id: 'o', type, subjectId, targetValue, deadline: null, status: 'active' }
  }
  it('moyenne générale : 13 vs 14 -> non atteint, écart 1', () => {
    const s = objectiveStatus(obj('general_average', 14), ctx)
    expect(s.current).toBe(13)
    expect(s.gap).toBe(1)
    expect(s.reached).toBe(false)
  })
  it('moyenne générale atteinte', () => expect(objectiveStatus(obj('general_average', 13), ctx).reached).toBe(true))
  it('moyenne d’une matière', () => expect(objectiveStatus(obj('subject_average', 12, 'p'), ctx).reached).toBe(true))
  it('moyenne d’une matière sans matière choisie -> current null, non atteint', () => {
    const s = objectiveStatus(obj('subject_average', 12), ctx)
    expect(s.current).toBeNull()
    expect(s.reached).toBe(false)
  })
  it('maîtrise des chapitres : 1 maîtrisé sur 4 -> 25 %', () => expect(objectiveStatus(obj('chapter_mastery', 50), ctx).current).toBe(25))
  it('progression d’une matière : 1 terminé sur 2 -> 50 %', () => expect(objectiveStatus(obj('progression', 50, 'p'), ctx).reached).toBe(true))
  it('avancement vers la cible entre 0 et 100', () => {
    expect(objectiveStatus(obj('general_average', 26), ctx).progress).toBe(50)
    expect(objectiveStatus(obj('general_average', 13), ctx).progress).toBe(100)
    expect(objectiveStatus(obj('general_average', 10), ctx).progress).toBe(100)
  })
  it('avancement null si cible nulle ou valeur inconnue', () => {
    expect(objectiveStatus(obj('general_average', 0), ctx).progress).toBeNull()
    expect(objectiveStatus(obj('subject_average', 12), ctx).progress).toBeNull()
  })
  it('sans chapitre -> current null', () => {
    expect(objectiveStatus(obj('progression', 50), { ...ctx, chapters: [] }).current).toBeNull()
  })
})

describe('utilitaires numériques', () => {
  it('almostEqual tolère les erreurs de flottants', () => expect(almostEqual(0.1 + 0.2, 0.3)).toBe(true))
  it('almostEqual distingue deux valeurs différentes', () => expect(almostEqual(1, 1.001)).toBe(false))
  it('roundTo', () => expect(roundTo(13.3333333, 2)).toBe(13.33))
})

describe('subjectTrends', () => {
  const sub = (id: string, over: Partial<Subject> = {}): Subject => ({ id, name: id, category: 'tronc', color: '#38bdf8', targetAverage: null, isArchived: false, createdAt: '', updatedAt: '', ...over })
  const e = (subjectId: string, score: number, date: string): Evaluation => ({ id: `${subjectId}${date}`, subjectId, title: 't', score, maxScore: 20, coefficient: 1, type: 'DS', date, chapterId: null, comment: null, createdAt: date, updatedAt: date })
  it('détecte une baisse, une hausse et une stabilité', () => {
    const evals = [
      e('a', 16, '2026-09-10'), e('a', 16, '2026-09-20'), e('a', 12, '2026-10-10'), e('a', 12, '2026-10-20'),
      e('b', 8, '2026-09-10'), e('b', 8, '2026-09-20'), e('b', 12, '2026-10-10'), e('b', 12, '2026-10-20'),
      e('c', 12, '2026-09-10'), e('c', 12.5, '2026-09-20'), e('c', 12, '2026-10-10'), e('c', 12.5, '2026-10-20'),
    ]
    const t = subjectTrends([sub('a'), sub('b'), sub('c')], evals)
    expect(t.map((x) => x.direction)).toEqual(['down', 'up', 'stable'])
    expect(t[0]!.delta).toBe(-4)
  })
  it('ignore les matières avec trop peu de notes, archivées ou sans note valide', () => {
    const evals = [e('a', 10, '2026-09-10'), e('a', 12, '2026-09-20'), e('a', 14, '2026-10-10'), e('z', 10, '2026-09-10'), e('z', 10, '2026-09-11'), e('z', 10, '2026-09-12'), e('z', 10, '2026-09-13')]
    expect(subjectTrends([sub('a'), sub('z', { isArchived: true })], evals)).toEqual([])
  })
  it('trie par date, pas par ordre de saisie', () => {
    const evals = [e('a', 12, '2026-10-20'), e('a', 12, '2026-10-10'), e('a', 16, '2026-09-20'), e('a', 16, '2026-09-10')]
    expect(subjectTrends([sub('a')], evals)[0]!.direction).toBe('down')
  })
})
