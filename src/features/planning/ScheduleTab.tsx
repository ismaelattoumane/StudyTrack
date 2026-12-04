import { useState, type FormEvent } from 'react'
import { Alert, Button, Card, Input } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { validateSlot, parseTime } from '../../services/planner'
import { plannerPrefsSchema } from '../../types/schemas'
import type { PlannerPrefs, ScheduleSlot } from '../../types/planner'
import { fieldErrors, parseNumber } from '../../utils/forms'
import { WEEKDAY_LABELS } from '../../utils/labels'
import { WeekGrid } from './WeekGrid'
import { weekStartOf } from '../../services/weekLayout'
import { currentMoment } from './planningActions'

function SlotForm() {
  const { data, run } = useAppData()
  const [days, setDays] = useState<number[]>([])
  const [start, setStart] = useState('08:00')
  const [end, setEnd] = useState('09:00')
  const [label, setLabel] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!data) return null
  const planner = data.planner

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!data) return
    if (label.trim() === '') return setError('Donnez un nom au cours')
    if (days.length === 0) return setError('Choisissez au moins un jour')
    for (const d of days) {
      const problem = validateSlot({ weekday: d, start, end })
      if (problem) return setError(problem)
    }
    setError(null)
    const added: ScheduleSlot[] = days.map((weekday) => ({ id: crypto.randomUUID(), weekday, start, end, label: label.trim() }))
    const err = await run(() => storage.savePlanner({ ...planner, schedule: [...planner.schedule, ...added] }))
    if (err) setError(err)
    else {
      setLabel('')
      setDays([])
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Input label="Cours ou activité" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ex. Maths, sport, trajet" />
      <fieldset>
        <legend className="text-sm font-medium text-text-secondary mb-2">Jours</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <label key={d} className="flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm">
              <input type="checkbox" checked={days.includes(d)} onChange={() => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))} />
              {WEEKDAY_LABELS[d]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Début" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        <Input label="Fin" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="submit">Ajouter au planning</Button>
    </form>
  )
}

function PrefsForm({ prefs }: { prefs: PlannerPrefs }) {
  const { data, run } = useAppData()
  const [windows, setWindows] = useState<Record<string, { on: boolean; start: string; end: string }>>(() =>
    Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => {
      const w = prefs.windows[String(d)]
      return [String(d), { on: w !== null && w !== undefined, start: w?.start ?? '17:30', end: w?.end ?? '21:00' }]
    }))
  )
  const [session, setSession] = useState(String(prefs.sessionMinutes))
  const [pause, setPause] = useState(String(prefs.breakMinutes))
  const [maxDay, setMaxDay] = useState(String(prefs.maxMinutesPerDay))
  const [auto, setAuto] = useState(prefs.autoPlan !== false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  if (!data) return null
  const planner = data.planner

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!data) return
    setSaved(false)
    setSubmitError(null)
    const found: Record<string, string> = {}
    const outWindows: PlannerPrefs['windows'] = {}
    for (const d of [1, 2, 3, 4, 5, 6, 7]) {
      const w = windows[String(d)]!
      if (!w.on) {
        outWindows[String(d)] = null
        continue
      }
      const s = parseTime(w.start)
      const en = parseTime(w.end)
      if (s === null || en === null || en <= s) found[`window${d}`] = `${WEEKDAY_LABELS[d]} : la fin doit être après le début`
      outWindows[String(d)] = { start: w.start, end: w.end }
    }
    const parsed = plannerPrefsSchema.safeParse({
      windows: outWindows,
      sessionMinutes: parseNumber(session),
      breakMinutes: parseNumber(pause),
      maxMinutesPerDay: parseNumber(maxDay),
      autoPlan: auto,
    })
    if (!parsed.success) Object.assign(found, fieldErrors(parsed.error))
    if (Object.keys(found).length > 0 || !parsed.success) {
      setErrors(found)
      return
    }
    setErrors({})
    const err = await run(() => storage.savePlanner({ ...planner, prefs: parsed.data }))
    if (err) setSubmitError(err)
    else setSaved(true)
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <label className="flex min-h-11 items-start gap-3 rounded-xl border border-border p-3">
        <input type="checkbox" checked={auto} onChange={(e) => { setSaved(false); setAuto(e.target.checked) }} className="mt-1 h-5 w-5" />
        <span>
          <span className="font-semibold">🤖 Planifier mes révisions automatiquement</span>
          <span className="block text-xs text-text-secondary">Les séances sont placées toutes seules avant chaque évaluation, et replacées si tu en rates une.</span>
        </span>
      </label>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-text-secondary mb-1">Quand puis-je réviser ?</legend>
        {[1, 2, 3, 4, 5, 6, 7].map((d) => {
          const w = windows[String(d)]!
          return (
            <div key={d} className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-11 w-36 items-center gap-2 text-sm">
                <input type="checkbox" checked={w.on} onChange={(e) => { setSaved(false); setWindows({ ...windows, [String(d)]: { ...w, on: e.target.checked } }) }} />
                {WEEKDAY_LABELS[d]}
              </label>
              {w.on && (
                <>
                  <input aria-label={`${WEEKDAY_LABELS[d]} : début`} type="time" value={w.start} onChange={(e) => { setSaved(false); setWindows({ ...windows, [String(d)]: { ...w, start: e.target.value } }) }} className="rounded-md border border-border bg-bg px-2 py-1 text-text" />
                  <span aria-hidden="true">–</span>
                  <input aria-label={`${WEEKDAY_LABELS[d]} : fin`} type="time" value={w.end} onChange={(e) => { setSaved(false); setWindows({ ...windows, [String(d)]: { ...w, end: e.target.value } }) }} className="rounded-md border border-border bg-bg px-2 py-1 text-text" />
                </>
              )}
              {errors[`window${d}`] && <span className="text-sm text-error" role="alert">{errors[`window${d}`]}</span>}
            </div>
          )
        })}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Durée d’une séance (min)" inputMode="numeric" value={session} onChange={(e) => { setSaved(false); setSession(e.target.value) }} error={errors.sessionMinutes} />
        <Input label="Pause entre séances (min)" inputMode="numeric" value={pause} onChange={(e) => { setSaved(false); setPause(e.target.value) }} error={errors.breakMinutes} />
        <Input label="Maximum par jour (min)" inputMode="numeric" value={maxDay} onChange={(e) => { setSaved(false); setMaxDay(e.target.value) }} error={errors.maxMinutesPerDay} />
      </div>
      {submitError && <Alert tone="error">{submitError}</Alert>}
      {saved && <Alert tone="success">Disponibilités enregistrées.</Alert>}
      <Button type="submit">Enregistrer les disponibilités</Button>
    </form>
  )
}

export function ScheduleTab() {
  const { data, run } = useAppData()
  const [actionError, setActionError] = useState<string | null>(null)
  const [today] = useState(() => currentMoment().date)
  if (!data) return null
  const planner = data.planner

  async function remove(id: string) {
    setActionError(null)
    const err = await run(() => storage.savePlanner({ ...planner, schedule: planner.schedule.filter((s) => s.id !== id) }))
    if (err) setActionError(err)
  }

  return (
    <div className="space-y-6">
      {planner.schedule.length > 0 && (
        <Card>
          <h2 className="mb-3 text-xl font-bold">📆 Ma semaine type</h2>
          <WeekGrid weekStart={weekStartOf(today)} mode="classes" />
        </Card>
      )}
      <Card>
        <h2 className="font-medium">Mon emploi du temps</h2>
        <p className="mt-1 text-sm text-text-secondary">Les révisions ne sont jamais proposées pendant ces créneaux (cours, sport, trajets…).</p>
        {actionError && <div className="mt-3"><Alert tone="error">{actionError}</Alert></div>}
        {planner.schedule.length === 0 ? (
          <p className="mt-4 text-sm text-text-secondary">Aucun cours saisi pour le moment.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => {
              const slots = planner.schedule.filter((s) => s.weekday === d).sort((a, b) => a.start.localeCompare(b.start))
              if (slots.length === 0) return null
              return (
                <section key={d} aria-label={WEEKDAY_LABELS[d]}>
                  <h3 className="text-sm font-semibold text-text-secondary">{WEEKDAY_LABELS[d]}</h3>
                  <ul className="mt-1 divide-y divide-border text-sm">
                    {slots.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                        <span>{s.start}–{s.end} · {s.label}</span>
                        <Button size="sm" variant="danger" onClick={() => remove(s.id)} aria-label={`Supprimer ${s.label} du ${WEEKDAY_LABELS[d]} à ${s.start}`}>Supprimer</Button>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        )}
        <div className="mt-6 border-t border-border pt-4">
          <h3 className="mb-3 text-sm font-semibold">Ajouter un cours</h3>
          <SlotForm />
        </div>
      </Card>

      <Card>
        <h2 className="font-medium mb-3">Mes disponibilités de travail</h2>
        <PrefsForm prefs={planner.prefs} />
      </Card>
    </div>
  )
}
