import type { Chapter, Evaluation, EvaluationType, Subject, SubjectCategory } from '../types'
import type { PlannerData, ScheduleSlot } from '../types/planner'
import type { BackupFile } from './backup/backup'
import { parseTime } from './planner'

// ---------- CSV ----------

/** Lit un CSV (séparateur ; ou , détecté sur la première ligne, guillemets, BOM, CRLF). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const firstLine = src.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === delimiter) {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      field = ''
      if (row.some((f) => f.trim() !== '')) rows.push(row)
      row = []
    } else field += c
  }
  row.push(field)
  if (row.some((f) => f.trim() !== '')) rows.push(row)
  return rows
}

function lookup<T>(table: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined
}

export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Index des colonnes à partir de l'en-tête (insensible à la casse et aux accents). Lève une Error si une colonne manque. */
function columns(header: string[], wanted: Record<string, string[]>): Record<string, number> {
  const norm = header.map(normalizeText)
  const out: Record<string, number> = {}
  for (const [key, names] of Object.entries(wanted)) {
    const idx = norm.findIndex((h) => names.some((n) => h === n || h.startsWith(n)))
    if (idx < 0) throw new Error(`Colonne « ${names[0]} » introuvable dans le fichier`)
    out[key] = idx
  }
  return out
}

/** Index d'une colonne facultative, -1 si absente. */
function optionalColumn(header: string[], names: string[]): number {
  const norm = header.map(normalizeText)
  return norm.findIndex((h) => names.some((n) => h === n || h.startsWith(n)))
}

// ---------- Emploi du temps ----------

const WEEKDAYS: Record<string, number> = { lun: 1, mar: 2, mer: 3, jeu: 4, ven: 5, sam: 6, dim: 7, lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6, dimanche: 7 }

export interface ImportedSlot {
  weekday: number
  start: string
  end: string
  label: string
}

export interface ScheduleParse {
  slots: ImportedSlot[]
  /** Lignes ignorées, avec la raison. */
  skipped: string[]
  /** Nombre de paires de créneaux qui se chevauchent le même jour (semaines A/B, groupes). */
  overlaps: number
}

function padTime(t: string): string | null {
  const m = parseTime(t)
  if (m === null) return null
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export function parseScheduleCsv(text: string): ScheduleParse {
  const rows = parseCsv(text)
  if (rows.length === 0) throw new Error('Le fichier est vide')
  const col = columns(rows[0]!, SCHEDULE_COLUMNS)
  const slots: ImportedSlot[] = []
  const skipped: string[] = []
  const seen = new Set<string>()
  rows.slice(1).forEach((r, i) => {
    const line = i + 2
    const label = (r[col.label!] ?? '').trim()
    const day = lookup(WEEKDAYS, normalizeText(r[col.day!] ?? '').replace(/ /g, ''))
    const start = padTime((r[col.start!] ?? '').trim())
    const end = padTime((r[col.end!] ?? '').trim())
    if (!label) return void skipped.push(`ligne ${line} : cours sans nom`)
    if (!day) return void skipped.push(`ligne ${line} : jour « ${r[col.day!] ?? ''} » non reconnu`)
    if (!start || !end) return void skipped.push(`ligne ${line} : heures invalides`)
    if (parseTime(end)! <= parseTime(start)!) return void skipped.push(`ligne ${line} : la fin doit être après le début`)
    const key = `${day}|${start}|${end}|${normalizeText(label)}`
    if (seen.has(key)) return // doublon exact : ignoré sans bruit
    seen.add(key)
    slots.push({ weekday: day, start, end, label })
  })
  let overlaps = 0
  for (let a = 0; a < slots.length; a++) {
    for (let b = a + 1; b < slots.length; b++) {
      const x = slots[a]!
      const y = slots[b]!
      if (x.weekday === y.weekday && parseTime(x.start)! < parseTime(y.end)! && parseTime(y.start)! < parseTime(x.end)!) overlaps++
    }
  }
  return { slots, skipped, overlaps }
}

/** Ajoute les créneaux importés au planning, ou remplace l'emploi du temps existant. Les doublons exacts ne sont pas répétés. */
export function mergeSchedule(planner: PlannerData, slots: ImportedSlot[], mode: 'replace' | 'append', newId: () => string): PlannerData {
  const base = mode === 'replace' ? [] : planner.schedule
  const key = (s: { weekday: number; start: string; end: string; label: string }) => `${s.weekday}|${s.start}|${s.end}|${normalizeText(s.label)}`
  const have = new Set(base.map(key))
  const added: ScheduleSlot[] = []
  for (const s of slots) {
    if (have.has(key(s))) continue
    have.add(key(s))
    added.push({ id: newId(), ...s })
  }
  return { ...planner, schedule: [...base, ...added] }
}

export type CsvKind = 'schedule' | 'evaluations'

const SCHEDULE_COLUMNS = { label: ['cours', 'matiere'], day: ['jours', 'jour'], start: ['debut'], end: ['fin'] }
const EVALUATION_COLUMNS = { name: ['nom'], score: ['note obtenue', 'note'], max: ['note maximale', 'bareme'], coef: ['coefficient', 'coef'], type: ['type'], date: ['date'], chapter: ['chapitre'] }

/** Reconnaît le type d'un fichier CSV d'après son en-tête (emploi du temps ou évaluations), null si inconnu. */
export function detectCsvKind(text: string): CsvKind | null {
  const rows = parseCsv(text)
  const header = rows[0]
  if (!header) return null
  try {
    columns(header, EVALUATION_COLUMNS)
    return 'evaluations'
  } catch {
    // pas des évaluations
  }
  try {
    columns(header, SCHEDULE_COLUMNS)
    return 'schedule'
  } catch {
    return null
  }
}

// ---------- Évaluations ----------

const MONTHS: Record<string, number> = {
  janv: 1, janvier: 1, fevr: 2, fev: 2, fevrier: 2, mars: 3, avr: 4, avril: 4, mai: 5, juin: 6, juil: 7, juillet: 7, aout: 8, sept: 9, septembre: 9, oct: 10, octobre: 10, nov: 11, novembre: 11, dec: 12, decembre: 12,
}

/** « 30 nov. » -> AAAA-MM-JJ, l'année étant déduite de l'année scolaire (septembre–décembre = année de début). Accepte aussi AAAA-MM-JJ et JJ/MM/AAAA. */
export function parsePronoteDate(raw: string, schoolYearStart: number): string | null {
  const s = raw.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  const fr = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s)
  let y: number, m: number, d: number
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])] as [number, number, number]
  else if (fr) [d, m, y] = [Number(fr[1]), Number(fr[2]), Number(fr[3])] as [number, number, number]
  else {
    const t = /^(\d{1,2})(?:er)?\s+([^\s]+)$/i.exec(s)
    if (!t) return null
    d = Number(t[1])
    const month = lookup(MONTHS, normalizeText(t[2]!).replace(/ /g, ''))
    if (!month) return null
    m = month
    y = m >= 9 ? schoolYearStart : schoolYearStart + 1
  }
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** « 3,50 » -> 3.5 ; vide -> null ; texte non numérique (code Abs., Disp.…) -> NaN. */
function parseNumber(raw: string): number | null {
  const t = raw.trim().replace(',', '.')
  if (t === '') return null
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN
}

const TYPES: Record<string, EvaluationType> = { ds: 'DS', dm: 'DM', oral: 'oral', interrogation: 'interrogation', projet: 'projet' }

/** Sépare « MATIERE - titre » (et « MATIERE > MATIERE - titre »). */
export function splitEvaluationName(raw: string): { subject: string; title: string } {
  let name = raw.trim()
  let subject = ''
  const arrow = name.indexOf(' > ')
  if (arrow >= 0) {
    subject = name.slice(0, arrow).trim()
    name = name.slice(arrow + 3).trim()
    if (normalizeText(name).startsWith(normalizeText(subject))) {
      const rest = name.slice(subject.length).replace(/^\s*-\s*/, '').trim()
      return { subject, title: rest }
    }
  }
  const dash = name.indexOf(' - ')
  if (dash < 0) return { subject: subject || name, title: subject ? name : '' }
  return { subject: subject || name.slice(0, dash).trim(), title: name.slice(dash + 3).trim() }
}

export interface ImportedEvaluation {
  line: number
  subjectRaw: string
  title: string
  score: number | null
  maxScore: number
  /** Barème absent du fichier : 20 supposé. */
  maxAssumed: boolean
  coefficient: number
  coefficientAssumed: boolean
  type: EvaluationType
  date: string
  chapterName: string | null
  /** Stats de classe, si le fichier a ces colonnes (« moyenne classe », « plus haute », « plus basse »). */
  classAverage: number | null
  classMax: number | null
  classMin: number | null
}

export interface EvaluationsParse {
  rows: ImportedEvaluation[]
  skipped: string[]
}

export function parseEvaluationsCsv(text: string, schoolYearStart: number): EvaluationsParse {
  const rows = parseCsv(text)
  if (rows.length === 0) throw new Error('Le fichier est vide')
  const col = columns(rows[0]!, EVALUATION_COLUMNS)
  const header = rows[0]!
  const classCols = {
    avg: optionalColumn(header, ['moyenne classe', 'moyenne de la classe', 'moy classe', 'moyenne']),
    max: optionalColumn(header, ['note la plus haute', 'plus haute', 'note max classe', 'max classe']),
    min: optionalColumn(header, ['note la plus basse', 'plus basse', 'note min classe', 'min classe']),
  }
  const classValue = (r: string[], idx: number): number | null => {
    if (idx < 0) return null
    const v = parseNumber(r[idx] ?? '')
    return v === null || Number.isNaN(v) || v < 0 ? null : v
  }
  const out: ImportedEvaluation[] = []
  const skipped: string[] = []
  rows.slice(1).forEach((r, i) => {
    const line = i + 2
    const { subject, title } = splitEvaluationName(r[col.name!] ?? '')
    if (!subject) return void skipped.push(`ligne ${line} : nom vide`)
    const date = parsePronoteDate(r[col.date!] ?? '', schoolYearStart)
    if (!date) return void skipped.push(`ligne ${line} : date « ${r[col.date!] ?? ''} » non reconnue`)
    const parsedScore = parseNumber(r[col.score!] ?? '')
    // un code comme « Abs. » ou « Disp. » signifie « pas de note »
    const score = parsedScore === null || Number.isNaN(parsedScore) ? null : parsedScore
    const rawMax = parseNumber(r[col.max!] ?? '')
    const rawCoef = parseNumber(r[col.coef!] ?? '')
    if (score !== null && score < 0) return void skipped.push(`ligne ${line} : note négative`)
    if (rawMax !== null && !(rawMax > 0)) return void skipped.push(`ligne ${line} : barème invalide`)
    if (rawCoef !== null && !(rawCoef > 0)) return void skipped.push(`ligne ${line} : coefficient invalide`)
    const chapter = (r[col.chapter!] ?? '').trim()
    out.push({
      line,
      subjectRaw: subject,
      title,
      score,
      maxScore: rawMax ?? 20,
      maxAssumed: rawMax === null,
      coefficient: rawCoef ?? 1,
      coefficientAssumed: rawCoef === null,
      type: lookup(TYPES, normalizeText(r[col.type!] ?? '')) ?? 'DS',
      date,
      chapterName: chapter === '' ? null : chapter,
      classAverage: classValue(r, classCols.avg),
      classMax: classValue(r, classCols.max),
      classMin: classValue(r, classCols.min),
    })
  })
  return { rows: out, skipped }
}

// ---------- Rattachement des matières ----------

export type SubjectChoice = { kind: 'existing'; subjectId: string } | { kind: 'create'; name: string; category: SubjectCategory }

/** Nom lisible à partir d'un nom en capitales (« ANGLAIS LV1 » -> « Anglais LV1 »). */
export function prettifySubjectName(raw: string): string {
  const base = raw.trim()
  if (base !== base.toUpperCase()) return base
  return base
    .toLowerCase()
    .split(/(\s+|-)/)
    .map((w) => (/^lv\d$/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join('')
}

/** Propose un rattachement pour chaque nom de matière du fichier : matière existante au nom équivalent, sinon création. */
export function autoMapSubjects(rawNames: string[], subjects: Subject[]): Record<string, SubjectChoice> {
  const byName = new Map(subjects.map((s) => [normalizeText(s.name), s]))
  const out: Record<string, SubjectChoice> = {}
  for (const raw of rawNames) {
    const hit = byName.get(normalizeText(raw))
    out[raw] = hit ? { kind: 'existing', subjectId: hit.id } : { kind: 'create', name: prettifySubjectName(raw), category: 'tronc' }
  }
  return out
}

// ---------- Fusion dans les données ----------

export interface EvaluationImportOptions {
  /** Importer aussi les évaluations sans note (elles n'entrent pas dans les moyennes). */
  includeUngraded: boolean
  /** Créer les chapitres cités dans le fichier s'ils n'existent pas. */
  createChapters: boolean
}

export interface EvaluationImportResult {
  file: BackupFile
  subjectsCreated: number
  chaptersCreated: number
  evaluationsAdded: number
  duplicates: number
  skippedUngraded: number
}

/**
 * Fusionne les évaluations importées dans une copie des données (rien n'est écrit ici).
 * Les évaluations déjà présentes (même matière, titre, date et note) ne sont pas dupliquées :
 * on peut donc réimporter un fichier mis à jour sans créer de doublons.
 */
export function planEvaluationImport(
  existing: BackupFile,
  rows: ImportedEvaluation[],
  mapping: Record<string, SubjectChoice>,
  options: EvaluationImportOptions,
  newId: () => string,
  nowIso: string,
  colors: string[]
): EvaluationImportResult {
  const subjects: Subject[] = [...existing.subjects]
  const chapters: Chapter[] = [...existing.chapters]
  const evaluations: Evaluation[] = [...existing.evaluations]
  let subjectsCreated = 0
  let chaptersCreated = 0
  let evaluationsAdded = 0
  let duplicates = 0
  let skippedUngraded = 0

  const subjectIdFor = new Map<string, string>()
  const resolveSubject = (raw: string): string => {
    const cached = subjectIdFor.get(raw)
    if (cached) return cached
    const choice = mapping[raw]
    if (!choice) throw new Error(`Aucune matière choisie pour « ${raw} »`)
    let id: string
    if (choice.kind === 'existing') {
      if (!subjects.some((s) => s.id === choice.subjectId)) throw new Error(`Matière inconnue pour « ${raw} »`)
      id = choice.subjectId
    } else {
      const name = choice.name.trim()
      if (name === '') throw new Error(`Donnez un nom à la nouvelle matière « ${raw} »`)
      // deux noms du fichier peuvent viser la même matière à créer
      const same = subjects.find((s) => normalizeText(s.name) === normalizeText(name))
      if (same) id = same.id
      else {
        id = newId()
        subjects.push({ id, name, category: choice.category, color: colors[subjects.length % colors.length] ?? '#38BDF8', targetAverage: null, isArchived: false, createdAt: nowIso, updatedAt: nowIso })
        subjectsCreated++
      }
    }
    subjectIdFor.set(raw, id)
    return id
  }

  const key = (subjectId: string, title: string, date: string, score: number | null) => `${subjectId}|${normalizeText(title)}|${date}|${score ?? ''}`
  const known = new Set(evaluations.map((e) => key(e.subjectId, e.title, e.date, e.score)))

  for (const r of rows) {
    if (r.score === null && !options.includeUngraded) {
      skippedUngraded++
      continue
    }
    const subjectId = resolveSubject(r.subjectRaw)
    const title = r.title === '' ? 'Évaluation' : r.title
    const k = key(subjectId, title, r.date, r.score)
    if (known.has(k)) {
      duplicates++
      continue
    }
    known.add(k)

    let chapterId: string | null = null
    if (r.chapterName) {
      const found = chapters.find((c) => c.subjectId === subjectId && normalizeText(c.title) === normalizeText(r.chapterName as string))
      if (found) chapterId = found.id
      else if (options.createChapters) {
        chapterId = newId()
        chapters.push({ id: chapterId, subjectId, title: r.chapterName, description: null, status: 'in_progress', startDate: null, endDate: null, createdAt: nowIso, updatedAt: nowIso })
        chaptersCreated++
      }
    }
    evaluations.push({ id: newId(), subjectId, title, score: r.score, maxScore: r.maxScore, coefficient: r.coefficientAssumed ? (subjects.find((s) => s.id === subjectId)?.defaultCoefficient ?? r.coefficient) : r.coefficient, type: r.type, date: r.date, chapterId, comment: null, classAverage: r.classAverage, classMax: r.classMax, classMin: r.classMin, createdAt: nowIso, updatedAt: nowIso })
    evaluationsAdded++
  }

  return { file: { ...existing, subjects, chapters, evaluations }, subjectsCreated, chaptersCreated, evaluationsAdded, duplicates, skippedUngraded }
}
