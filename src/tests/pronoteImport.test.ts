import { describe, it, expect } from 'vitest'
import {
  autoMapSubjects, detectCsvKind, mergeSchedule, normalizeText, parseCsv, parseEvaluationsCsv, parsePronoteDate, parseScheduleCsv,
  planEvaluationImport, prettifySubjectName, splitEvaluationName,
} from '../services/pronoteImport'
import { validateBackup, SCHEMA_VERSION, type BackupFile } from '../services/backup/backup'
import { emptyPlanner } from '../services/planner'
import { subjectAverage } from '../services/calculations'
import type { Subject } from '../types'

// Extraits réels exportés par l'extension de l'utilisateur.
const SCHEDULE = `"Cours";"Jours";"Début";"Fin"
"PHILOSOPHIE";"mar.";"07:55";"08:50"
"MATHEMATIQUES";"mar.";"10:05";"12:00"
"HISTOIRE-GEOGRAPHIE";"mar.";"07:55";"09:50"
"ENS. MORAL & CIVIQUE";"mar.";"12:05";"12:55"
"ANGLAIS LV1";"mar.";"12:05";"12:55"
"MATHEMATIQUES";"mer.";"07:55";"09:50"
"ENSEIGN.SCIENTIFIQUE";"ven.";"13:55";"14:50"
"ENSEIGN.SCIENTIFIQUE";"ven.";"14:55";"15:50"
"PHILOSOPHIE";"ven.";"16:00";"16:55"
`

const EVALS = `"Nom";"Note obtenue";"Note maximale (barème)";"Coefficient";"Type";"Date";"Chapitre concerné"
"ANGLAIS LV1 - cartoon à l'oral";"3,50";"10";"";"Oral";"30 nov.";""
"HISTOIRE-GEOGRAPHIE - TD tiotalitarisme";"";"2";"";"";"27 nov.";""
"ANGLAIS LV1 - CE Rihanna ou Obama";"11,50";"";"";"";"26 nov.";""
"NUMERIQUE SC.INFORM. - Piles files";"22,50";"25";"";"";"20 nov.";""
"HISTOIRE-GEOGRAPHIE - DS Histoire Etude de documents";"10,50";"";"";"DS";"12 nov.";""
"MATHEMATIQUES";"10,25";"";"";"";"12 nov.";""
"HISTOIRE-GEOGRAPHIE - Distanciel Nuit de Cristal";"";"5";"";"";"10 nov.";"Nuit de Cristal"
"NUMERIQUE SC.INFORM. - Poo";"21,50";"25";"";"Projet";"16 oct.";"Programmation orientée objet"
"MATHEMATIQUES";"8,75";"";"";"";"14 oct.";""
"NUMERIQUE SC.INFORM. - Sujets poo";"20,00";"21";"";"Projet";"9 oct.";"Programmation orientée objet"
"ESPAGNOL LV2 > ESPAGNOL LV2 - Participation orale";"5,00";"10";"";"Oral";"5 oct.";""
"MATHEMATIQUES";"8,50";"";"";"";"17 sept.";""
"ANGLAIS LV1 - VOC AI";"10,00";"10";"";"Interrogation";"16 sept.";""
`

const T = '2026-12-01T10:00:00.000Z'
const subject = (id: string, name: string): Subject => ({ id, name, category: 'tronc', color: '#38BDF8', targetAverage: null, isArchived: false, createdAt: T, updatedAt: T })
const emptyFile = (over: Partial<BackupFile> = {}): BackupFile => ({ schemaVersion: SCHEMA_VERSION, exportedAt: T, subjects: [], evaluations: [], chapters: [], notions: [], revisionSessions: [], objectives: [], settings: null, planner: null, ...over })
let n = 0
const newId = () => `id${++n}`
const OPTS = { includeUngraded: false, createChapters: true }

describe('parseCsv', () => {
  it('gère guillemets, point-virgule, BOM, CRLF et guillemets doublés', () => {
    expect(parseCsv('﻿"a";"b ""x"" c"\r\n"1";"2;3"\r\n')).toEqual([['a', 'b "x" c'], ['1', '2;3']])
  })
  it('détecte la virgule comme séparateur et ignore les lignes vides', () => {
    expect(parseCsv('a,b\n\n1,2\n')).toEqual([['a', 'b'], ['1', '2']])
  })
})

describe('parsePronoteDate', () => {
  it('déduit l’année de l’année scolaire', () => {
    expect(parsePronoteDate('30 nov.', 2026)).toBe('2026-11-30')
    expect(parsePronoteDate('17 sept.', 2026)).toBe('2026-09-17')
    expect(parsePronoteDate('5 déc.', 2026)).toBe('2026-12-05')
    expect(parsePronoteDate('12 janv.', 2026)).toBe('2027-01-12')
    expect(parsePronoteDate('3 févr.', 2026)).toBe('2027-02-03')
    expect(parsePronoteDate('1er oct.', 2026)).toBe('2026-10-01')
    expect(parsePronoteDate('14 juil.', 2026)).toBe('2027-07-14')
  })
  it('accepte les formats ISO et JJ/MM/AAAA, refuse le reste', () => {
    expect(parsePronoteDate('2026-10-05', 2026)).toBe('2026-10-05')
    expect(parsePronoteDate('05/10/2026', 2026)).toBe('2026-10-05')
    expect(parsePronoteDate('31 nov.', 2026)).toBeNull()
    expect(parsePronoteDate('bientôt', 2026)).toBeNull()
    expect(parsePronoteDate('', 2026)).toBeNull()
  })
})

describe('splitEvaluationName', () => {
  it('cas du fichier', () => {
    expect(splitEvaluationName('ANGLAIS LV1 - cartoon à l\'oral')).toEqual({ subject: 'ANGLAIS LV1', title: 'cartoon à l\'oral' })
    expect(splitEvaluationName('MATHEMATIQUES')).toEqual({ subject: 'MATHEMATIQUES', title: '' })
    expect(splitEvaluationName('HISTOIRE-GEOGRAPHIE - TD QCM Totalitarisme')).toEqual({ subject: 'HISTOIRE-GEOGRAPHIE', title: 'TD QCM Totalitarisme' })
    expect(splitEvaluationName('ESPAGNOL LV2 > ESPAGNOL LV2 - Participation orale')).toEqual({ subject: 'ESPAGNOL LV2', title: 'Participation orale' })
  })
})

describe('parseScheduleCsv', () => {
  it('lit les créneaux et compte les chevauchements (semaines A/B)', () => {
    const r = parseScheduleCsv(SCHEDULE)
    expect(r.slots).toHaveLength(9)
    expect(r.skipped).toEqual([])
    expect(r.slots[0]).toEqual({ weekday: 2, start: '07:55', end: '08:50', label: 'PHILOSOPHIE' })
    // mardi : Philo/HG à 7h55, EMC/Anglais à 12h05
    expect(r.overlaps).toBe(2)
  })
  it('ignore les lignes invalides avec un message, et les doublons exacts', () => {
    const r = parseScheduleCsv('Cours;Jours;Début;Fin\nMaths;xyz;08:00;09:00\nMaths;lun.;9:00;8:00\nMaths;lun.;8:00;9:00\nMaths;lun.;08:00;09:00\n;lun.;08:00;09:00\n')
    expect(r.slots).toHaveLength(1)
    expect(r.slots[0]!.start).toBe('08:00')
    expect(r.skipped).toHaveLength(3)
  })
  it('refuse un fichier sans les colonnes attendues', () => {
    expect(() => parseScheduleCsv('a;b\n1;2')).toThrow('introuvable')
    expect(() => parseScheduleCsv('')).toThrow()
  })
})

describe('mergeSchedule', () => {
  const slots = parseScheduleCsv(SCHEDULE).slots
  it('remplace ou ajoute sans doublon', () => {
    const p = emptyPlanner()
    p.schedule = [{ id: 'old', weekday: 1, start: '08:00', end: '09:00', label: 'Ancien' }]
    expect(mergeSchedule(p, slots, 'replace', newId).schedule).toHaveLength(9)
    const added = mergeSchedule(p, slots, 'append', newId)
    expect(added.schedule).toHaveLength(10)
    expect(mergeSchedule(added, slots, 'append', newId).schedule).toHaveLength(10)
  })
})

describe('parseEvaluationsCsv : stats de classe facultatives', () => {
  const csv = 'Nom;Note obtenue;Note maximale;Coefficient;Type;Date;Chapitre;Moyenne classe;Note la plus haute;Note la plus basse\nPHILOSOPHIE > PHILOSOPHIE - Dissertation;12;20;1;DS;01/12/2026;;13,5;15;12\nHISTOIRE > HISTOIRE - Quiz;10;20;1;DS;02/12/2026;;;;\n'
  it('lit les colonnes de classe quand elles existent', () => {
    const r = parseEvaluationsCsv(csv, 2026)
    expect(r.rows[0]).toMatchObject({ classAverage: 13.5, classMax: 15, classMin: 12 })
    expect(r.rows[1]).toMatchObject({ classAverage: null, classMax: null, classMin: null })
  })
  it('reste compatible avec un fichier sans ces colonnes', () => {
    const r = parseEvaluationsCsv('Nom;Note obtenue;Note maximale;Coefficient;Type;Date;Chapitre\nMATHS > MATHS - DS;12;20;1;DS;01/12/2026;\n', 2026)
    expect(r.rows[0]).toMatchObject({ classAverage: null, classMax: null, classMin: null })
  })
})

describe('parseEvaluationsCsv', () => {
  const r = parseEvaluationsCsv(EVALS, 2026)
  it('lit toutes les lignes', () => {
    expect(r.skipped).toEqual([])
    expect(r.rows).toHaveLength(13)
  })
  it('virgule décimale, barème absent supposé à 20, coefficient absent supposé à 1', () => {
    const oral = r.rows[0]!
    expect(oral).toMatchObject({ subjectRaw: 'ANGLAIS LV1', title: 'cartoon à l\'oral', score: 3.5, maxScore: 10, maxAssumed: false, coefficient: 1, coefficientAssumed: true, type: 'oral', date: '2026-11-30' })
    const ce = r.rows[2]!
    expect(ce.score).toBe(11.5)
    expect(ce.maxScore).toBe(20)
    expect(ce.maxAssumed).toBe(true)
  })
  it('note vide = non notée ; type inconnu = DS ; chapitre conservé', () => {
    expect(r.rows[1]!.score).toBeNull()
    expect(r.rows[3]!.type).toBe('DS')
    expect(r.rows[6]!.chapterName).toBe('Nuit de Cristal')
    expect(r.rows[7]!.type).toBe('projet')
  })
  it('signale les lignes illisibles', () => {
    const bad = parseEvaluationsCsv('Nom;Note obtenue;Note maximale;Coefficient;Type;Date;Chapitre\nMATHS;12;20;;;pas une date;\nMATHS;12;0;;;1 oct.;\nMATHS;12;20;-2;;1 oct.;\n;12;20;;;1 oct.;\n', 2026)
    expect(bad.rows).toHaveLength(0)
    expect(bad.skipped).toHaveLength(4)
  })
  it('refuse un fichier sans les colonnes attendues', () => {
    expect(() => parseEvaluationsCsv('x;y\n1;2', 2026)).toThrow('introuvable')
  })
})

describe('autoMapSubjects / prettifySubjectName', () => {
  it('rattache à une matière existante malgré casse, accents et ponctuation', () => {
    const m = autoMapSubjects(['MATHEMATIQUES', 'ANGLAIS LV1', 'HISTOIRE-GEOGRAPHIE'], [subject('m', 'Mathématiques'), subject('h', 'Histoire - Géographie')])
    expect(m['MATHEMATIQUES']).toEqual({ kind: 'existing', subjectId: 'm' })
    expect(m['HISTOIRE-GEOGRAPHIE']).toEqual({ kind: 'existing', subjectId: 'h' })
    expect(m['ANGLAIS LV1']).toEqual({ kind: 'create', name: 'Anglais LV1', category: 'tronc' })
  })
  it('mise en forme des noms en capitales', () => {
    expect(prettifySubjectName('HISTOIRE-GEOGRAPHIE')).toBe('Histoire-Geographie')
    expect(prettifySubjectName('ESPAGNOL LV2')).toBe('Espagnol LV2')
    expect(prettifySubjectName('Déjà joli')).toBe('Déjà joli')
    expect(normalizeText('  Éducation  Physique ')).toBe('education physique')
  })
})

describe('planEvaluationImport', () => {
  const rows = parseEvaluationsCsv(EVALS, 2026).rows
  const raws = [...new Set(rows.map((r) => r.subjectRaw))]
  const mapping = autoMapSubjects(raws, [])

  it('crée matières, chapitres et évaluations ; les non notées sont ignorées par défaut', () => {
    const r = planEvaluationImport(emptyFile(), rows, mapping, OPTS, newId, T, ['#111111', '#222222'])
    expect(r.subjectsCreated).toBe(5)
    expect(r.chaptersCreated).toBe(1) // « Programmation orientée objet » partagé par 2 évaluations ; « Nuit de Cristal » est sur une éval non notée ignorée
    expect(r.skippedUngraded).toBe(2)
    expect(r.evaluationsAdded).toBe(11)
    expect(r.duplicates).toBe(0)
  })

  it('le résultat est une sauvegarde valide (intégrité référentielle)', () => {
    const r = planEvaluationImport(emptyFile(), rows, mapping, { includeUngraded: true, createChapters: true }, newId, T, ['#38BDF8'])
    expect(r.chaptersCreated).toBe(2)
    expect(() => validateBackup(JSON.parse(JSON.stringify(r.file)))).not.toThrow()
  })

  it('les moyennes calculées sont cohérentes avec les notes du fichier', () => {
    const r = planEvaluationImport(emptyFile(), rows, mapping, OPTS, newId, T, ['#38BDF8'])
    const maths = r.file.subjects.find((s) => s.name === 'Mathematiques')!
    // 10,25 + 8,75 + 8,50 sur 20, coefficient 1 -> 27,5 / 3
    expect(subjectAverage(r.file.evaluations.filter((e) => e.subjectId === maths.id))).toBeCloseTo(9.1667, 3)
    const nsi = r.file.subjects.find((s) => s.name.startsWith('Numerique'))!
    // 22,5/25, 21,5/25, 20/21 ramenés sur 20
    const expected = ((22.5 / 25) * 20 + (21.5 / 25) * 20 + (20 / 21) * 20) / 3
    expect(subjectAverage(r.file.evaluations.filter((e) => e.subjectId === nsi.id))).toBeCloseTo(expected, 6)
  })

  it('utilise le coefficient par défaut de la matière quand le fichier n’en donne pas', () => {
    const mathRaw = raws.find((r) => normalizeText(r).startsWith('mathematiques'))!
    const sub = { id: 'm', name: 'Maths', category: 'tronc' as const, color: '#38BDF8', targetAverage: null, defaultCoefficient: 4, isArchived: false, createdAt: T, updatedAt: T }
    const file = { ...emptyFile(), subjects: [sub] }
    const r = planEvaluationImport(file, rows.filter((x) => x.subjectRaw === mathRaw), { [mathRaw]: { kind: 'existing', subjectId: 'm' } }, OPTS, newId, T, ['#38BDF8'])
    expect(r.evaluationsAdded).toBeGreaterThan(0)
    expect(r.file.evaluations.every((e) => e.coefficient === 4)).toBe(true)
  })

  it('réimporter le même fichier ne crée aucun doublon', () => {
    const first = planEvaluationImport(emptyFile(), rows, mapping, OPTS, newId, T, ['#38BDF8'])
    const subjectsNow = first.file.subjects
    const again = planEvaluationImport(first.file, rows, autoMapSubjects(raws, subjectsNow), OPTS, newId, T, ['#38BDF8'])
    expect(again.evaluationsAdded).toBe(0)
    expect(again.duplicates).toBe(11)
    expect(again.subjectsCreated).toBe(0)
    expect(again.chaptersCreated).toBe(0)
    expect(again.file.evaluations).toHaveLength(first.file.evaluations.length)
  })

  it('utilise une matière existante et un chapitre existant', () => {
    const existing = emptyFile({
      subjects: [subject('m', 'Mathématiques')],
      chapters: [{ id: 'c', subjectId: 'nsi', title: 'Programmation orientée objet', description: null, status: 'done', startDate: null, endDate: null, createdAt: T, updatedAt: T }],
    })
    const map = autoMapSubjects(raws, existing.subjects)
    map['NUMERIQUE SC.INFORM.'] = { kind: 'create', name: 'NSI', category: 'specialite' }
    const r = planEvaluationImport({ ...existing, subjects: [...existing.subjects] }, rows, map, OPTS, newId, T, ['#38BDF8'])
    expect(r.subjectsCreated).toBe(4)
    expect(r.file.evaluations.filter((e) => e.subjectId === 'm')).toHaveLength(3)
  })

  it('refuse un rattachement manquant ou un nom vide', () => {
    expect(() => planEvaluationImport(emptyFile(), rows, {}, OPTS, newId, T, [])).toThrow('Aucune matière')
    const bad = { ...mapping, MATHEMATIQUES: { kind: 'create' as const, name: ' ', category: 'tronc' as const } }
    expect(() => planEvaluationImport(emptyFile(), rows, bad, OPTS, newId, T, [])).toThrow('nom')
  })

  it('sans « créer les chapitres », les évaluations sont importées sans chapitre', () => {
    const r = planEvaluationImport(emptyFile(), rows, mapping, { includeUngraded: false, createChapters: false }, newId, T, ['#38BDF8'])
    expect(r.chaptersCreated).toBe(0)
    expect(r.file.evaluations.every((e) => e.chapterId === null)).toBe(true)
  })
})

describe('codes de notes Pronote', () => {
  it('« Abs. » et « Disp. » sont traités comme non notés, une note négative est refusée', () => {
    const r = parseEvaluationsCsv('Nom;Note obtenue;Note maximale;Coefficient;Type;Date;Chapitre\nMATHS - a;Abs.;20;;;1 oct.;\nMATHS - b;Disp.;20;;;2 oct.;\nMATHS - c;-3;20;;;3 oct.;\n', 2026)
    expect(r.rows.map((x) => x.score)).toEqual([null, null])
    expect(r.skipped).toHaveLength(1)
  })
})

describe('detectCsvKind', () => {
  it('reconnaît emploi du temps et évaluations d’après l’en-tête', () => {
    expect(detectCsvKind('Cours;Jours;Début;Fin\nMATHS;lundi;08:00;09:00\n')).toBe('schedule')
    expect(detectCsvKind('Nom;Note obtenue;Note maximale;Coefficient;Type;Date;Chapitre\n')).toBe('evaluations')
  })
  it('refuse un fichier inconnu ou vide', () => {
    expect(detectCsvKind('a;b;c\n1;2;3\n')).toBeNull()
    expect(detectCsvKind('')).toBeNull()
  })
})
