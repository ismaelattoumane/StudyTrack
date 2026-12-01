import { describe, it, expect } from 'vitest'
import { emptyPlanner } from '../services/planner'
import { validateBackup, parseBackupText, summarizeBackup, checkIntegrity, SCHEMA_VERSION, type BackupFile } from '../services/backup/backup'

const T = '2026-01-01T10:00:00.000Z'

function validBackup(): BackupFile {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: T,
    subjects: [{ id: 's1', name: 'Maths', category: 'specialite', color: '#38BDF8', targetAverage: 15, isArchived: false, createdAt: T, updatedAt: T }],
    chapters: [{ id: 'c1', subjectId: 's1', title: 'Suites', description: null, status: 'in_progress', startDate: '2026-01-05', endDate: null, createdAt: T, updatedAt: T }],
    notions: [{ id: 'n1', chapterId: 'c1', title: 'Limite', description: null, masteryLevel: 'learning', lastReviewedAt: null, comment: null }],
    evaluations: [
      { id: 'e1', subjectId: 's1', title: 'DS1', score: 14, maxScore: 20, coefficient: 2, type: 'DS', date: '2026-01-10', chapterId: 'c1', comment: null, createdAt: T, updatedAt: T },
    ],
    revisionSessions: [
      { id: 'r1', subjectId: 's1', chapterId: 'c1', date: '2026-01-12', duration: 45, comment: null, masteryBefore: 'discovered', masteryAfter: 'learning' },
    ],
    objectives: [{ id: 'o1', type: 'subject_average', subjectId: 's1', targetValue: 16, deadline: null, status: 'active' }],
    settings: { theme: 'dark', schoolYear: '2026-2027', dashboardPreferences: {}, calculationPreferences: { generalAverageMode: 'weighted', subjectWeights: { s1: 3 } } },
    planner: null,
  }
}

/** Clone modifiable et volontairement non typé pour fabriquer des fichiers invalides. */
function mutable(): Record<string, any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  return JSON.parse(JSON.stringify(validBackup()))
}

describe('validateBackup : fichier valide', () => {
  it('accepte une sauvegarde cohérente', () => {
    expect(() => validateBackup(validBackup())).not.toThrow()
  })
  it('accepte une base vide avec settings null', () => {
    const empty = { ...validBackup(), subjects: [], chapters: [], notions: [], evaluations: [], revisionSessions: [], objectives: [], settings: null, planner: null }
    expect(() => validateBackup(empty)).not.toThrow()
  })
  it('résume le contenu', () => {
    const s = summarizeBackup(validateBackup(validBackup()))
    expect(s.subjects).toBe(1)
    expect(s.evaluations).toBe(1)
    expect(s.chapters).toBe(1)
    expect(s.notions).toBe(1)
    expect(s.revisionSessions).toBe(1)
    expect(s.objectives).toBe(1)
  })
  it('conserve les identifiants tels quels', () => {
    expect(validateBackup(validBackup()).evaluations[0].id).toBe('e1')
  })
})

describe('validateBackup : format et version', () => {
  it('refuse ce qui n’est pas un objet', () => {
    expect(() => validateBackup(null)).toThrow()
    expect(() => validateBackup([])).toThrow()
    expect(() => validateBackup('texte')).toThrow()
    expect(() => validateBackup(42)).toThrow()
  })
  it('refuse une version inconnue', () => {
    const f = mutable()
    f.schemaVersion = 'abc'
    expect(() => validateBackup(f)).toThrow('Version de sauvegarde inconnue')
  })
  it('refuse une version plus récente avec un message dédié', () => {
    const f = mutable()
    f.schemaVersion = 99
    expect(() => validateBackup(f)).toThrow('plus récente')
  })
  it('refuse l’absence de schemaVersion', () => {
    const f = mutable()
    delete f.schemaVersion
    expect(() => validateBackup(f)).toThrow()
  })
  it('refuse une liste manquante', () => {
    const f = mutable()
    delete f.evaluations
    expect(() => validateBackup(f)).toThrow('invalide')
  })
  it('refuse un sujet vide { }', () => {
    const f = mutable()
    f.subjects = [{}]
    expect(() => validateBackup(f)).toThrow('invalide')
  })
  it('parseBackupText : JSON corrompu', () => {
    expect(() => parseBackupText('{ pas du json')).toThrow('JSON valide')
  })
  it('parseBackupText : aller-retour texte', () => {
    expect(() => parseBackupText(JSON.stringify(validBackup()))).not.toThrow()
  })
})

describe('validateBackup : règles d’intégrité des données (cahier 6.3)', () => {
  it('refuse une note négative', () => {
    const f = mutable()
    f.evaluations[0].score = -1
    expect(() => validateBackup(f)).toThrow('invalide')
  })
  it('refuse un barème nul', () => {
    const f = mutable()
    f.evaluations[0].maxScore = 0
    expect(() => validateBackup(f)).toThrow('invalide')
  })
  it('refuse un coefficient nul ou négatif', () => {
    const f = mutable()
    f.evaluations[0].coefficient = 0
    expect(() => validateBackup(f)).toThrow('invalide')
    f.evaluations[0].coefficient = -2
    expect(() => validateBackup(f)).toThrow('invalide')
  })
  it('refuse une date invalide', () => {
    const f = mutable()
    f.evaluations[0].date = 'pas-une-date'
    expect(() => validateBackup(f)).toThrow('invalide')
  })
  it('refuse un statut de chapitre inconnu', () => {
    const f = mutable()
    f.chapters[0].status = 'fini'
    expect(() => validateBackup(f)).toThrow('invalide')
  })
  it('refuse un niveau de maîtrise inconnu', () => {
    const f = mutable()
    f.notions[0].masteryLevel = 'expert'
    expect(() => validateBackup(f)).toThrow('invalide')
  })
  it('refuse un objectif de moyenne hors de 0-20 sur une matière', () => {
    const f = mutable()
    f.subjects[0].targetAverage = 25
    expect(() => validateBackup(f)).toThrow('invalide')
  })
  it('refuse un coefficient de matière négatif dans les paramètres', () => {
    const f = mutable()
    f.settings.calculationPreferences.subjectWeights = { s1: -1 }
    expect(() => validateBackup(f)).toThrow('invalide')
  })
})

describe('validateBackup : relations', () => {
  it('refuse une évaluation vers une matière inexistante', () => {
    const f = mutable()
    f.evaluations[0].subjectId = 'inconnue'
    expect(() => validateBackup(f)).toThrow('incohérente')
  })
  it('refuse un chapitre vers une matière inexistante', () => {
    const f = mutable()
    f.chapters[0].subjectId = 'inconnue'
    expect(() => validateBackup(f)).toThrow('incohérente')
  })
  it('refuse une notion vers un chapitre inexistant', () => {
    const f = mutable()
    f.notions[0].chapterId = 'inconnu'
    expect(() => validateBackup(f)).toThrow('incohérente')
  })
  it('refuse une évaluation vers un chapitre inexistant', () => {
    const f = mutable()
    f.evaluations[0].chapterId = 'inconnu'
    expect(() => validateBackup(f)).toThrow('incohérente')
  })
  it('refuse une séance vers un chapitre inexistant', () => {
    const f = mutable()
    f.revisionSessions[0].chapterId = 'inconnu'
    expect(() => validateBackup(f)).toThrow('incohérente')
  })
  it('refuse un objectif vers une matière inexistante', () => {
    const f = mutable()
    f.objectives[0].subjectId = 'inconnue'
    expect(() => validateBackup(f)).toThrow('incohérente')
  })
  it('refuse une évaluation liée à un chapitre d’une autre matière', () => {
    const f = mutable()
    f.subjects.push({ ...f.subjects[0], id: 's2', name: 'Physique' })
    f.evaluations[0].subjectId = 's2'
    expect(() => validateBackup(f)).toThrow('autre matière')
  })
  it('refuse des identifiants en double', () => {
    const f = mutable()
    f.subjects.push({ ...f.subjects[0] })
    expect(() => validateBackup(f)).toThrow('double')
  })
  it('limite la liste des problèmes à 10', () => {
    const f = mutable()
    f.evaluations = Array.from({ length: 30 }, (_, i) => ({ ...f.evaluations[0], id: `x${i}`, subjectId: 'inconnue' }))
    expect(checkIntegrity(f as BackupFile)).toHaveLength(10)
  })
})

describe('validateBackup : version 1 et planning', () => {
  it('migre une sauvegarde v1 (sans planning)', () => {
    const f = mutable()
    f.schemaVersion = 1
    delete f.planner
    const migrated = validateBackup(f)
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION)
    expect(migrated.planner).toBeNull()
  })

  it('accepte un planning valide', () => {
    const f = mutable()
    f.planner = emptyPlanner()
    f.planner.exams = [{ id: 'x1', subjectId: 's1', title: 'DS', date: '2027-01-20', chapterIds: ['c1'], notionIds: ['n1'] }]
    f.planner.planItems = [{ id: 'i1', examId: 'x1', chapterId: 'c1', notionIds: [], date: '2027-01-15', start: '18:00', end: '18:45', status: 'proposed', recap: false }]
    f.planner.schedule = [{ id: 'k1', weekday: 1, start: '08:00', end: '09:00', label: 'Maths' }]
    const out = validateBackup(f)
    expect(summarizeBackup(out).exams).toBe(1)
    expect(summarizeBackup(out).scheduleSlots).toBe(1)
  })

  it('refuse une séance qui pointe vers une évaluation inexistante', () => {
    const f = mutable()
    f.planner = emptyPlanner()
    f.planner.planItems = [{ id: 'i1', examId: 'absent', chapterId: null, notionIds: [], date: '2027-01-15', start: '18:00', end: '18:45', status: 'proposed', recap: false }]
    expect(() => validateBackup(f)).toThrow('incohérente')
  })

  it('refuse une évaluation à venir liée à un chapitre d’une autre matière ou à une matière inexistante', () => {
    const f = mutable()
    f.planner = emptyPlanner()
    f.planner.exams = [{ id: 'x1', subjectId: 'zzz', title: 'DS', date: '2027-01-20', chapterIds: [], notionIds: [] }]
    expect(() => validateBackup(f)).toThrow('incohérente')
  })

  it('refuse un créneau d’emploi du temps invalide et une note de bac hors 0–20', () => {
    const f = mutable()
    f.planner = emptyPlanner()
    f.planner.schedule = [{ id: 'k1', weekday: 1, start: '10:00', end: '09:00', label: 'Maths' }]
    expect(() => validateBackup(f)).toThrow()
    const g = mutable()
    g.planner = emptyPlanner()
    g.planner.bac.examGrades = { frenchWritten: 25 }
    expect(() => validateBackup(g)).toThrow()
  })
})

describe('validateBackup : périodes du bulletin', () => {
  it('accepte des périodes valides et refuse une période inversée', () => {
    const f = mutable()
    f.settings.calculationPreferences.periods = [{ id: 'p1', name: 'T1', start: '2026-09-01', end: '2026-12-04' }]
    expect(() => validateBackup(f)).not.toThrow()
    f.settings.calculationPreferences.periods = [{ id: 'p1', name: 'T1', start: '2026-12-04', end: '2026-09-01' }]
    expect(() => validateBackup(f)).toThrow()
  })
})
