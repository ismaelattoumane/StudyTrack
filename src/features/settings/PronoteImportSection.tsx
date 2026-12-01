import { useState, type ChangeEvent } from 'react'
import { Alert, Button, Card } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { mergeSchedule, parseEvaluationsCsv, parseScheduleCsv, type EvaluationsParse, type ScheduleParse } from '../../services/pronoteImport'
import { errorMessage } from '../../utils/forms'
import { plural } from '../../utils/format'
import { resolveSettings } from '../../utils/settings'
import { WEEKDAY_LABELS } from '../../utils/labels'
import { EvaluationsImportModal } from './EvaluationsImportModal'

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

  if (!data) return null
  const settings = resolveSettings(data.settings)

  async function readFile(e: ChangeEvent<HTMLInputElement>, handle: (text: string, name: string) => void) {
    const input = e.target
    const f = input.files?.[0]
    if (!f) return
    setMessage(null)
    try {
      handle(await f.text(), f.name)
    } catch (err) {
      setMessage({ tone: 'error', text: `Import refusé, vos données sont intactes. ${errorMessage(err)}.` })
    } finally {
      input.value = ''
    }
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
        Importez les fichiers CSV de votre extension : l’emploi du temps et les évaluations. Vous pouvez réimporter un fichier mis à jour sans créer de doublons.
      </p>

      <div className="mt-4 space-y-6">
        <div>
          <label htmlFor="import-schedule" className="block text-sm font-medium text-text-secondary mb-1">Emploi du temps (.csv)</label>
          <input
            id="import-schedule"
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            className="text-sm text-text-secondary"
            onChange={(e) => void readFile(e, (text, name) => setSchedule({ parsed: parseScheduleCsv(text), name }))}
          />
          {schedule && (
            <div className="mt-3 space-y-3">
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
        </div>

        <div>
          <label htmlFor="import-evals" className="block text-sm font-medium text-text-secondary mb-1">Évaluations et notes (.csv)</label>
          <input
            id="import-evals"
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            className="text-sm text-text-secondary"
            onChange={(e) => void readFile(e, (text) => setEvals(parseEvaluationsCsv(text, schoolYearStart(settings.schoolYear))))}
          />
        </div>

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
