import { describe, it, expect } from 'vitest'
import { BAC_LINES, TOTAL_COEFFICIENT, autoTerminaleAverage, computeBac, emptyBacProfile, mentionFor } from '../services/bac'
import type { Evaluation, Subject } from '../types'

function subject(id: string, over: Partial<Subject> = {}): Subject {
  return { id, name: id, category: 'tronc', color: '#38bdf8', targetAverage: null, isArchived: false, createdAt: '2026-09-01T00:00:00Z', updatedAt: '2026-09-01T00:00:00Z', ...over }
}
function ev(subjectId: string, score: number, coefficient = 1, maxScore = 20): Evaluation {
  return { id: `${subjectId}-${score}-${coefficient}`, subjectId, title: 't', score, maxScore, coefficient, type: 'DS', date: '2026-10-01', chapterId: null, comment: null, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z' }
}

describe('BAC_LINES', () => {
  it('totalise 100 points : 60 d’épreuves et 40 de contrôle continu', () => {
    const sum = (g: string) => BAC_LINES.filter((l) => l.group === g).reduce((a, l) => a + l.coef, 0)
    expect(sum('anticipated') + sum('terminal')).toBe(60)
    expect(sum('cc')).toBe(40)
    expect(BAC_LINES.reduce((a, l) => a + l.coef, 0)).toBe(TOTAL_COEFFICIENT)
  })
  it('a des identifiants uniques', () => {
    expect(new Set(BAC_LINES.map((l) => l.id)).size).toBe(BAC_LINES.length)
  })
})

describe('mentionFor', () => {
  it('suit les seuils 10 / 12 / 14 / 16', () => {
    expect(mentionFor(null).label).toBeNull()
    expect(mentionFor(9.99).label).toBeNull()
    expect(mentionFor(10).label).toBe('Passable')
    expect(mentionFor(11.99).label).toBe('Passable')
    expect(mentionFor(12).label).toBe('Assez bien')
    expect(mentionFor(14).label).toBe('Bien')
    expect(mentionFor(16).label).toBe('Très bien')
    expect(mentionFor(19).threshold).toBe(16)
  })
  it('tolère les erreurs d’arrondi flottant', () => {
    expect(mentionFor(12 - 1e-12).label).toBe('Assez bien')
  })
})

describe('computeBac', () => {
  it('profil vide : aucune note, pas de moyenne ni de mention', () => {
    const r = computeBac(emptyBacProfile(), [], [])
    expect(r.average).toBeNull()
    expect(r.knownCoef).toBe(0)
    expect(r.mention.label).toBeNull()
    expect(r.remainingCoef).toBe(100)
  })

  it('pondère les épreuves anticipées par leur coefficient', () => {
    const p = emptyBacProfile()
    p.examGrades = { frenchWritten: 14, frenchOral: 16, maths: 10 }
    const r = computeBac(p, [], [])
    // (5*14 + 5*16 + 2*10) / 12 = 170 / 12
    expect(r.knownCoef).toBe(12)
    expect(r.points).toBe(170)
    expect(r.average).toBeCloseTo(14.17, 2)
    expect(r.mention.label).toBe('Bien')
  })

  it('ajoute les moyennes de première et les moyennes automatiques de terminale', () => {
    const p = emptyBacProfile()
    p.examGrades = { frenchWritten: 12 }
    p.premiereAverages = { histoireGeo1: 14 }
    p.subjectMapping = { hg: 'histoireGeo' }
    const r = computeBac(p, [subject('hg')], [ev('hg', 10), ev('hg', 16)])
    const hgT = r.lines.find((l) => l.line.id === 'histoireGeoT')!
    expect(hgT.grade).toBe(13)
    expect(hgT.source).toBe('auto')
    // (5*12 + 3*14 + 3*13) / 11
    expect(r.average).toBeCloseTo((60 + 42 + 39) / 11, 2)
  })

  it('une saisie manuelle de terminale prime sur le calcul automatique', () => {
    const p = emptyBacProfile()
    p.subjectMapping = { hg: 'histoireGeo' }
    p.terminaleOverrides = { histoireGeoT: 18 }
    const r = computeBac(p, [subject('hg')], [ev('hg', 10)])
    const l = r.lines.find((x) => x.line.id === 'histoireGeoT')!
    expect(l.grade).toBe(18)
    expect(l.source).toBe('saisie')
  })

  it('ignore les notes hors 0–20 ou invalides', () => {
    const p = emptyBacProfile()
    p.examGrades = { frenchWritten: 25, frenchOral: -1, maths: Number.NaN }
    expect(computeBac(p, [], []).average).toBeNull()
  })

  it('une note à 0 est une vraie note', () => {
    const p = emptyBacProfile()
    p.examGrades = { frenchWritten: 0 }
    const r = computeBac(p, [], [])
    expect(r.average).toBe(0)
    expect(r.knownCoef).toBe(5)
  })

  it('applique les coefficients modifiés', () => {
    const p = emptyBacProfile()
    p.examGrades = { frenchWritten: 10, frenchOral: 20 }
    p.coefficientOverrides = { frenchOral: 15 }
    const r = computeBac(p, [], [])
    expect(r.average).toBeCloseTo((5 * 10 + 15 * 20) / 20, 2)
  })

  it('ignore un coefficient modifié invalide', () => {
    const p = emptyBacProfile()
    p.examGrades = { frenchWritten: 10 }
    p.coefficientOverrides = { frenchWritten: -3 }
    expect(computeBac(p, [], []).knownCoef).toBe(5)
  })

  it('calcule la moyenne nécessaire sur le reste pour chaque mention', () => {
    const p = emptyBacProfile()
    p.examGrades = { frenchWritten: 14, frenchOral: 14, maths: 14 } // 12 coef à 14
    const r = computeBac(p, [], [])
    expect(r.remainingCoef).toBe(88)
    const tb = r.targets.find((t) => t.threshold === 16)!
    // (100*16 - 12*14) / 88 = 1432 / 88
    expect(tb.neededAverage).toBeCloseTo(16.27, 2)
    expect(tb.status).toBe('possible')
    expect(r.targets.find((t) => t.threshold === 10)!.neededAverage).toBeCloseTo((1000 - 168) / 88, 2)
  })

  it('signale une mention déjà acquise ou impossible', () => {
    const high = emptyBacProfile()
    for (const l of BAC_LINES.filter((x) => x.group !== 'terminal')) {
      if (l.group === 'anticipated') high.examGrades[l.id] = 20
      else if (l.year === 'premiere') high.premiereAverages[l.id] = 20
      else high.terminaleOverrides[l.id] = 20
    }
    const r = computeBac(high, [], [])
    // 100 - 60... coefficients connus = 100 - 48 = 52, tous à 20 => 1040 points
    expect(r.targets.find((t) => t.threshold === 10)!.status).toBe('acquired')
    const low = emptyBacProfile()
    for (const l of BAC_LINES.filter((x) => x.group !== 'terminal')) {
      if (l.group === 'anticipated') low.examGrades[l.id] = 2
      else if (l.year === 'premiere') low.premiereAverages[l.id] = 2
      else low.terminaleOverrides[l.id] = 2
    }
    expect(computeBac(low, [], []).targets.find((t) => t.threshold === 16)!.status).toBe('impossible')
  })

  it('no_remaining quand tout est noté', () => {
    const p = emptyBacProfile()
    for (const l of BAC_LINES) {
      if (l.group !== 'cc') p.examGrades[l.id] = 15
      else if (l.year === 'premiere') p.premiereAverages[l.id] = 15
      else p.terminaleOverrides[l.id] = 15
    }
    const r = computeBac(p, [], [])
    expect(r.remainingCoef).toBe(0)
    expect(r.average).toBe(15)
    expect(r.targets.every((t) => t.status === 'no_remaining')).toBe(true)
  })
})

describe('autoTerminaleAverage', () => {
  it('moyenne les matières rattachées (poids égaux) et ignore archivées / sans note', () => {
    const p = emptyBacProfile()
    p.subjectMapping = { a: 'lva', b: 'lva', c: 'lva', d: 'lva' }
    const subjects = [subject('a'), subject('b'), subject('c', { isArchived: true }), subject('d')]
    const evals = [ev('a', 10), ev('b', 16), ev('c', 0)]
    expect(autoTerminaleAverage('lva', p, subjects, evals)).toBe(13)
  })
  it('null si rien n’est rattaché ou noté', () => {
    expect(autoTerminaleAverage('eps', emptyBacProfile(), [subject('a')], [ev('a', 12)])).toBeNull()
  })
})
