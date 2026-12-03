import { useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Card, Input, LoadingState, ProgressBar, Select } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { BAC_LINES, CC_COMPONENT_LABELS, TOTAL_COEFFICIENT, computeBac, type BacLineResult } from '../../services/bac'
import type { CcComponent, PlannerData } from '../../types/planner'
import type { Evaluation, Subject } from '../../types'
import { formatNote } from '../../utils/format'
import { profileFromState, stateFromProfile, type BacFormState } from '../../utils/bacForm'

const COMPONENT_OPTIONS = [
  { value: '', label: 'Aucune' },
  ...Object.entries(CC_COMPONENT_LABELS).map(([value, label]) => ({ value, label })),
]

const SOURCE_LABELS = { epreuve: 'saisie', saisie: 'saisie', auto: 'calculée depuis vos notes' } as const

interface FormProps {
  planner: PlannerData
  subjects: Subject[]
  evaluations: Evaluation[]
}

function BacForm({ planner, subjects, evaluations }: FormProps) {
  const { run } = useAppData()
  const [form, setForm] = useState<BacFormState>(() => stateFromProfile(planner.bac))
  const [saved, setSaved] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const { profile, errors } = profileFromState(form)
  const result = computeBac(profile, subjects, evaluations)
  const hasErrors = Object.keys(errors).length > 0

  function setGrade(group: 'examGrades' | 'premiereAverages' | 'terminaleOverrides' | 'coefficients', id: string, value: string) {
    setSaved(false)
    setForm((f) => ({ ...f, [group]: { ...f[group], [id]: value } }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaved(false)
    setSubmitError(null)
    if (hasErrors) return
    const err = await run(() => storage.savePlanner({ ...planner, bac: profile }))
    if (err) setSubmitError(err)
    else setSaved(true)
  }

  const byGroup = (g: string) => result.lines.filter((l) => l.line.group === g)
  const premiere = result.lines.filter((l) => l.line.group === 'cc' && l.line.year === 'premiere')
  const terminale = result.lines.filter((l) => l.line.group === 'cc' && l.line.year === 'terminale')

  function gradeField(l: BacLineResult, group: 'examGrades' | 'premiereAverages' | 'terminaleOverrides', prefix: string, label?: string, hint?: string) {
    return (
      <Input
        key={l.line.id}
        label={`${label ?? l.line.label} (coef. ${l.coef})`}
        inputMode="decimal"
        placeholder="/ 20"
        value={form[group][l.line.id] ?? ''}
        onChange={(e) => setGrade(group, l.line.id, e.target.value)}
        error={errors[`${prefix}.${l.line.id}`]}
        hint={hint}
      />
    )
  }

  const percentKnown = (result.knownCoef / TOTAL_COEFFICIENT) * 100

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Card>
        <h2 className="font-medium">Où j’en suis au bac</h2>
        {result.average === null ? (
          <p className="mt-2 text-sm text-text-secondary">Saisissez une note ci-dessous (ou rattachez vos matières) pour voir votre moyenne provisoire.</p>
        ) : (
          <div className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-2">
            <div>
              <p className="text-4xl font-semibold" aria-live="polite">{formatNote(result.average)} <span className="text-lg text-text-secondary">/ 20</span></p>
              <p className="text-sm text-text-secondary">moyenne provisoire</p>
            </div>
            <div>
              <Badge variant={result.mention.label ? 'success' : 'default'}>{result.mention.label ?? 'Pas encore de mention'}</Badge>
              <p className="mt-1 text-sm text-text-secondary">mention actuelle</p>
            </div>
          </div>
        )}
        <div className="mt-4">
          <ProgressBar value={percentKnown} label="Part du bac prise en compte" />
          <details className="mt-1 text-xs text-text-secondary">
            <summary className="cursor-pointer py-1">{result.knownCoef} points sur {TOTAL_COEFFICIENT} pris en compte — détails</summary>
            <p className="mt-1">
              Les épreuves de terminale (philosophie, grand oral, spécialités) ne sont pas comptées tant que vous n’y avez pas saisi de note. Les options facultatives ne sont pas incluses.
            </p>
          </details>
        </div>
      </Card>

      {result.average !== null && (
        <Card>
          <h2 className="font-medium">Quelle moyenne il me faut sur le reste ?</h2>
          <p className="mt-1 text-sm text-text-secondary">
            Sur les {result.remainingCoef} points de coefficient encore inconnus (épreuves terminales et contrôle continu pas encore noté), pour obtenir chaque mention.
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {result.targets.map((t) => (
              <li key={t.threshold} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                <span>{t.label} <span className="text-text-secondary">(≥ {t.threshold})</span></span>
                <span>
                  {t.status === 'acquired' && <Badge variant="success">Déjà assurée</Badge>}
                  {t.status === 'possible' && <span className="font-medium">{formatNote(t.neededAverage)} / 20 de moyenne</span>}
                  {t.status === 'impossible' && <Badge variant="error">Hors d’atteinte</Badge>}
                  {t.status === 'no_remaining' && <span className="text-text-secondary">Tout est noté</span>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <h2 className="font-medium">Épreuves anticipées de première</h2>
        <p className="mt-1 text-sm text-text-secondary">Les notes obtenues l’an dernier.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">{byGroup('anticipated').map((l) => gradeField(l, 'examGrades', 'exam'))}</div>
      </Card>

      <Card>
        <h2 className="font-medium">Contrôle continu : première</h2>
        <p className="mt-1 text-sm text-text-secondary">Vos moyennes annuelles de première (bulletins), à saisir.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">{premiere.map((l) => gradeField(l, 'premiereAverages', 'premiere'))}</div>
      </Card>

      <Card>
        <h2 className="font-medium">Contrôle continu : terminale</h2>
        <p className="mt-1 text-sm text-text-secondary">
          Calculé automatiquement à partir de vos notes de l’année pour les matières rattachées ci-dessous. Vous pouvez remplacer la valeur à la main (par exemple avec la moyenne du bulletin).
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {terminale.map((l) =>
            gradeField(
              l,
              'terminaleOverrides',
              'terminale',
              undefined,
              l.grade !== null ? `Actuellement ${formatNote(l.grade)} / 20 (${l.source === 'auto' ? SOURCE_LABELS.auto : SOURCE_LABELS.saisie})` : 'Aucune note pour le moment'
            )
          )}
        </div>
      </Card>

      <Card>
        <h2 className="font-medium">Rattacher mes matières</h2>
        <p className="mt-1 text-sm text-text-secondary">Indiquez à quelle matière du bac correspond chaque matière suivie. Plusieurs matières peuvent être rattachées à la même (moyenne simple).</p>
        {subjects.length === 0 ? (
          <p className="mt-3 text-sm text-text-secondary">Ajoutez d’abord des matières.</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {subjects.map((s) => (
              <Select
                key={s.id}
                label={s.name}
                value={form.mapping[s.id] ?? ''}
                onChange={(e) => {
                  setSaved(false)
                  setForm((f) => ({ ...f, mapping: { ...f.mapping, [s.id]: e.target.value as CcComponent | '' } }))
                }}
                options={COMPONENT_OPTIONS}
              />
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-text-secondary">Les spécialités et la philosophie ne sont pas rattachées : leurs épreuves se passent en fin d’année.</p>
      </Card>

      <Card>
        <details>
          <summary className="cursor-pointer font-medium">Épreuves de terminale (facultatif)</summary>
          <p className="mt-2 text-sm text-text-secondary">À renseigner seulement quand vous aurez passé ces épreuves, ou pour simuler un scénario.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">{byGroup('terminal').map((l) => gradeField(l, 'examGrades', 'exam'))}</div>
        </details>
      </Card>

      <Card>
        <details>
          <summary className="cursor-pointer font-medium">Coefficients</summary>
          <p className="mt-2 text-sm text-text-secondary">
            Coefficients du bac général, session 2027 (total {TOTAL_COEFFICIENT}). Ils proviennent de sites d’information : vérifiez-les sur le site officiel de l’Éducation nationale et corrigez-les ici si besoin. Laissez vide pour la valeur par défaut.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {BAC_LINES.map((l) => (
              <Input
                key={l.id}
                label={l.label}
                inputMode="decimal"
                placeholder={String(l.coef)}
                value={form.coefficients[l.id] ?? ''}
                onChange={(e) => setGrade('coefficients', l.id, e.target.value)}
                error={errors[`coef.${l.id}`]}
              />
            ))}
          </div>
        </details>
      </Card>

      {hasErrors && <Alert tone="error">Corrigez les champs en erreur avant d’enregistrer.</Alert>}
      {submitError && <Alert tone="error">{submitError}</Alert>}
      {saved && <Alert tone="success">Bac enregistré.</Alert>}
      <Button type="submit" disabled={hasErrors}>Enregistrer</Button>
    </form>
  )
}

export function BacPage() {
  const { data, error } = useAppData()
  if (!data) return <LoadingState error={error} />
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Bac</h1>
      <p className="text-sm text-text-secondary">
        Bac général 2027 · résultat provisoire (notes déjà saisies).
      </p>
      <BacForm planner={data.planner} subjects={data.subjects.filter((s) => !s.isArchived)} evaluations={data.evaluations} />
    </div>
  )
}
