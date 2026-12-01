import { useState, type FormEvent } from 'react'
import { Alert, Button, Card, Input, LoadingState, Select } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { settingsSchema } from '../../types/schemas'
import type { Settings, Subject } from '../../types'
import { fieldErrors, parseNumber } from '../../utils/forms'
import { DASHBOARD_SECTIONS, getHiddenSections, resolveSettings } from '../../utils/settings'
import { BackupSection } from './BackupSection'
import { SyncSection } from './SyncSection'

const MODE_OPTIONS = [
  { value: 'simple', label: 'Moyenne des matières (même poids pour chacune)' },
  { value: 'weighted', label: 'Moyenne pondérée (coefficient par matière)' },
]

interface FormProps {
  settings: Settings
  subjects: Subject[]
}

function PreferencesForm({ settings, subjects }: FormProps) {
  const { run } = useAppData()
  const [schoolYear, setSchoolYear] = useState(settings.schoolYear)
  const [mode, setMode] = useState<'simple' | 'weighted'>(settings.calculationPreferences.generalAverageMode)
  const [weights, setWeights] = useState<Record<string, string>>(() =>
    Object.fromEntries(subjects.map((s) => [s.id, settings.calculationPreferences.subjectWeights?.[s.id] !== undefined ? String(settings.calculationPreferences.subjectWeights[s.id]) : '']))
  )
  const [hidden, setHidden] = useState<string[]>(getHiddenSections(settings))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  function toggleSection(id: string, visible: boolean) {
    setSaved(false)
    setHidden((h) => (visible ? h.filter((x) => x !== id) : [...h, id]))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaved(false)
    setSubmitError(null)
    const found: Record<string, string> = {}
    const subjectWeights: Record<string, number> = {}
    for (const s of subjects) {
      const raw = weights[s.id] ?? ''
      const n = parseNumber(raw)
      if (n === null) continue
      if (Number.isNaN(n) || n <= 0) found[`weight-${s.id}`] = 'Le coefficient doit être un nombre supérieur à 0'
      else subjectWeights[s.id] = n
    }
    const candidate: Settings = {
      theme: 'dark',
      schoolYear: schoolYear.trim(),
      dashboardPreferences: { ...settings.dashboardPreferences, hiddenSections: hidden },
      calculationPreferences: { generalAverageMode: mode, ...(Object.keys(subjectWeights).length > 0 ? { subjectWeights } : {}) },
    }
    const parsed = settingsSchema.safeParse(candidate)
    if (!parsed.success) Object.assign(found, { ...fieldErrors(parsed.error), ...found })
    if (Object.keys(found).length > 0 || !parsed.success) {
      setErrors(found)
      return
    }
    setErrors({})
    const err = await run(() => storage.saveSettings(parsed.data))
    if (err) setSubmitError(err)
    else setSaved(true)
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Card>
        <h2 className="font-medium mb-4">Calculs</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Année scolaire" value={schoolYear} onChange={(e) => { setSaved(false); setSchoolYear(e.target.value) }} error={errors.schoolYear} />
          <Select
            label="Méthode de la moyenne générale"
            value={mode}
            onChange={(e) => {
              setSaved(false)
              setMode(e.target.value as 'simple' | 'weighted')
            }}
            options={MODE_OPTIONS}
          />
        </div>
        <p className="mt-3 text-xs text-text-secondary">
          Il s’agit de votre moyenne scolaire personnelle. Les coefficients ci-dessous ne sont ni ceux des évaluations de vos enseignants, ni les coefficients officiels du baccalauréat.
        </p>

        {mode === 'weighted' && (
          <fieldset className="mt-4">
            <legend className="text-sm font-medium text-text-secondary mb-2">Coefficient de chaque matière (vide = 1)</legend>
            {subjects.length === 0 ? (
              <p className="text-sm text-text-secondary">Aucune matière pour le moment.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {subjects.map((s) => (
                  <Input
                    key={s.id}
                    label={s.name}
                    inputMode="decimal"
                    value={weights[s.id] ?? ''}
                    onChange={(e) => {
                      setSaved(false)
                      setWeights({ ...weights, [s.id]: e.target.value })
                    }}
                    error={errors[`weight-${s.id}`]}
                    placeholder="1"
                  />
                ))}
              </div>
            )}
          </fieldset>
        )}
      </Card>

      <Card>
        <h2 className="font-medium mb-1">Dashboard</h2>
        <p className="text-sm text-text-secondary mb-3">Choisissez les blocs affichés.</p>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">Blocs du dashboard</legend>
          {DASHBOARD_SECTIONS.map((s) => (
            <label key={s.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!hidden.includes(s.id)} onChange={(e) => toggleSection(s.id, e.target.checked)} />
              {s.label}
            </label>
          ))}
        </fieldset>
      </Card>

      {submitError && <Alert tone="error">{submitError}</Alert>}
      {saved && <Alert tone="success">Réglages enregistrés.</Alert>}
      <Button type="submit">Enregistrer les réglages</Button>
    </form>
  )
}

export function SettingsPage() {
  const { data, error } = useAppData()
  const [version, setVersion] = useState(0)

  if (!data) return <LoadingState error={error} />

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Paramètres</h1>
      <PreferencesForm key={version} settings={resolveSettings(data.settings)} subjects={data.subjects.filter((s) => !s.isArchived)} />
      <SyncSection />
      <BackupSection onImported={() => setVersion((v) => v + 1)} />
      <Card>
        <h2 className="font-medium mb-2">À savoir</h2>
        <p className="text-sm text-text-secondary">
          Les données sont stockées dans le navigateur de cet appareil. Elles peuvent être perdues si vous effacez les données du site, changez de navigateur ou d’appareil. Une sauvegarde exportée est le seul moyen de les récupérer.
        </p>
      </Card>
    </div>
  )
}
