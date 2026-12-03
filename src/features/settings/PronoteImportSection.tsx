import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Alert, Button, Card } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { autoMapSubjects, detectCsvKind, mergeSchedule, parseEvaluationsCsv, parseScheduleCsv, type EvaluationsParse, type ScheduleParse } from '../../services/pronoteImport'
import { errorMessage } from '../../utils/forms'
import { plural } from '../../utils/format'
import { resolveSettings } from '../../utils/settings'
import { WEEKDAY_LABELS } from '../../utils/labels'
import { EvaluationsImportModal } from './EvaluationsImportModal'
import { hasIncoming, subscribeIncoming, takeIncoming, type IncomingFile } from '../../services/importInbox'
import { importEvaluations, summarizeEvaluationImport } from './importActions'

/** Année de début de l'année scolaire : celle des réglages, sinon déduite de la date du jour (à partir d'août). */
function schoolYearStart(schoolYear: string): number {
  const m = /(\d{4})/.exec(schoolYear)
  if (m) return Number(m[1])
  const d = new Date()
  return d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1
}

export function PronoteImportSection() {
  const { data, run } = useAppData()
  const [schedule, setSchedule] = useState<{ parsed: ScheduleParse; name: string } | null>(null)
  const [mode, setMode] = useState<'replace' | 'append'>('replace')
  const [evals, setEvals] = useState<EvaluationsParse | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)

  // fichiers envoyés par l'extension : traités dès qu'ils arrivent (ou à l'ouverture de la page, une fois les données chargées)
  const ready = data !== null
  const handlerRef = useRef<(items: IncomingFile[]) => Promise<void>>(async () => {})
  useEffect(() => {
    handlerRef.current = handleTexts
  })
  useEffect(() => {
    if (!ready) return
    const take = () => {
      if (hasIncoming()) void Promise.resolve().then(() => handlerRef.current(takeIncoming()))
    }
    take()
    return subscribeIncoming(take)
  }, [ready])

  if (!data) return null
  const settings = resolveSettings(data.settings)

  /** Import direct quand toutes les matières du fichier existent déjà ; sinon l'écran de rattachement s'ouvre. */
  async function handleEvaluations(parsed: EvaluationsParse): Promise<string | null> {
    if (!data) return null
    const names = [...new Set(parsed.rows.map((r) => r.subjectRaw))]
    const mapping = autoMapSubjects(names, data.subjects)
    if (parsed.rows.length === 0 || !names.every((n) => mapping[n]?.kind === 'existing')) {
      setEvals(parsed)
      return null
    }
    let summary = ''
    const err = await run(async () => {
      const result = await importEvaluations(storage, parsed.rows, mapping, { includeUngraded: false, createChapters: true })
      summary = result.evaluationsAdded === 0 ? `✅ Rien de nouveau : tout est déjà à jour${result.duplicates ? ` (${plural(result.duplicates, 'note connue', 'notes connues')})` : ''}.` : `✅ ${summarizeEvaluationImport(result)}`
    })
    if (err) throw new Error(err)
    if (parsed.skipped.length > 0) summary += ` ${plural(parsed.skipped.length, 'ligne ignorée', 'lignes ignorées')}.`
    return summary
  }

  async function handleFiles(files: File[]) {
    if (files.length === 0) return
    const items: IncomingFile[] = []
    for (const f of files) items.push({ name: f.name, text: await f.text() })
    await handleTexts(items)
  }

  async function handleTexts(items: IncomingFile[]) {
    if (items.length === 0) return
    setMessage(null)
    setBusy(true)
    const done: string[] = []
    const problems: string[] = []
    for (const f of items) {
      try {
        const text = f.text
        const kind = detectCsvKind(text)
        if (kind === 'schedule') setSchedule({ parsed: parseScheduleCsv(text), name: f.name })
        else if (kind === 'evaluations') {
          const summary = await handleEvaluations(parseEvaluationsCsv(text, schoolYearStart(settings.schoolYear)))
          if (summary) done.push(summary)
        } else problems.push(`« ${f.name} » : fichier non reconnu (ni emploi du temps, ni évaluations)`)
      } catch (err) {
        problems.push(`« ${f.name} » : ${errorMessage(err)}`)
      }
    }
    setBusy(false)
    if (problems.length > 0) setMessage({ tone: 'error', text: `Import refusé, vos données sont intactes. ${problems.join(' ; ')}.` })
    else if (done.length > 0) setMessage({ tone: 'success', text: done.join(' ') })
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const files = Array.from<File>(input.files ?? [])
    input.value = ''
    void handleFiles(files)
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDragging(false)
    void handleFiles(Array.from<File>(e.dataTransfer.files))
  }

  async function importSchedule() {
    if (!schedule || !data) return
    setBusy(true)
    const next = mergeSchedule(data.planner, schedule.parsed.slots, mode, () => crypto.randomUUID())
    const err = await run(() => storage.savePlanner(next))
    setBusy(false)
    if (err) setMessage({ tone: 'error', text: `Import échoué, vos données sont intactes. ${err}` })
    else {
      setMessage({ tone: 'success', text: `Emploi du temps importé : ${plural(next.schedule.length, 'créneau', 'créneaux')} au total.` })
      setSchedule(null)
    }
  }

  const days = schedule ? [...new Set(schedule.parsed.slots.map((s) => s.weekday))].sort().map((d) => WEEKDAY_LABELS[d]).join(', ') : ''

  return (
    <Card>
      <h2 className="font-medium">Importer depuis Pronote</h2>
      <p className="mt-1 text-sm text-text-secondary">
        Le plus simple : dans l’extension Pronote, clique « Envoyer vers StudyTrack ». Sinon, importez ici les fichiers CSV (emploi du temps, évaluations). Réimporter ne crée pas de doublons.
      </p>

      <div className="mt-4 space-y-6">
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${dragging ? 'border-accent bg-interactive' : 'border-border'}`}
        >
          <p className="text-4xl" aria-hidden="true">📥</p>
          <p className="mt-2 text-lg font-semibold">Glisse ici tes fichiers Pronote</p>
          <p className="text-sm text-text-secondary">Emploi du temps ou notes : je reconnais tout seul. Les notes déjà importées sont ignorées.</p>
          <label className="gradient-fun pop mt-4 inline-flex min-h-11 cursor-pointer items-center rounded-xl px-5 text-base font-bold text-bg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-text">
            Choisir des fichiers
            <input type="file" multiple accept=".csv,text/csv" disabled={busy} className="sr-only" onChange={onPick} />
          </label>
        </div>

        {schedule && (
          <div className="space-y-3">
            <Alert tone="info">
              <p>
                « {schedule.name} » : {plural(schedule.parsed.slots.length, 'créneau', 'créneaux')} ({days}).
              </p>
              {schedule.parsed.overlaps > 0 && (
                <p>
                  {plural(schedule.parsed.overlaps, 'chevauchement', 'chevauchements')} : cours de semaines A/B ou de groupes différents. Tous sont considérés comme occupés, aucune révision n’est proposée sur ces horaires.
                </p>
              )}
              {schedule.parsed.skipped.length > 0 && <p>{plural(schedule.parsed.skipped.length, 'ligne ignorée', 'lignes ignorées')} : {schedule.parsed.skipped.slice(0, 3).join(' ; ')}.</p>}
            </Alert>
            <fieldset className="space-y-1">
              <legend className="text-sm font-medium text-text-secondary">Que faire de l’emploi du temps actuel ?</legend>
              <label className="flex min-h-9 items-center gap-2 text-sm">
                <input type="radio" name="schedule-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                Le remplacer par celui du fichier
              </label>
              <label className="flex min-h-9 items-center gap-2 text-sm">
                <input type="radio" name="schedule-mode" checked={mode === 'append'} onChange={() => setMode('append')} />
                Ajouter les créneaux du fichier (sans doublon)
              </label>
            </fieldset>
            <div className="flex gap-2">
              <Button onClick={() => void importSchedule()} disabled={busy || schedule.parsed.slots.length === 0}>Importer l’emploi du temps</Button>
              <Button variant="ghost" onClick={() => setSchedule(null)}>Annuler</Button>
            </div>
          </div>
        )}

        {message && <Alert tone={message.tone}>{message.text}</Alert>}
      </div>

      {evals && (
        <EvaluationsImportModal
          parsed={evals}
          onClose={() => setEvals(null)}
          onDone={(text) => setMessage({ tone: 'success', text })}
        />
      )}
    </Card>
  )
}
