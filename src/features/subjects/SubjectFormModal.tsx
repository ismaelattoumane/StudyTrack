import { useState, type FormEvent } from 'react'
import { Button, Input, Modal, Select, Alert } from '../../components/ui'
import { storage } from '../../services/storageFactory'
import { subjectSchema } from '../../types/schemas'
import type { Subject, SubjectCategory } from '../../types'
import { useAppData } from '../../hooks/useAppData'
import { CATEGORY_LABELS, optionsOf } from '../../utils/labels'
import { DEFAULT_SUBJECT_COLOR, SUBJECT_COLORS } from '../../utils/colors'
import { fieldErrors, parseNumber, type FieldErrors } from '../../utils/forms'

interface Props {
  /** null = création, sinon modification de cette matière. */
  subject: Subject | null
  onClose: () => void
}

export function SubjectFormModal({ subject, onClose }: Props) {
  const { data, run } = useAppData()
  const [name, setName] = useState(subject?.name ?? '')
  const [category, setCategory] = useState<SubjectCategory>(subject?.category ?? 'tronc')
  const [color, setColor] = useState(subject?.color ?? DEFAULT_SUBJECT_COLOR)
  const [target, setTarget] = useState(subject && subject.targetAverage !== null ? String(subject.targetAverage) : '')
  const [defaultCoef, setDefaultCoef] = useState(subject?.defaultCoefficient ? String(subject.defaultCoefficient) : '')
  const [applyToExisting, setApplyToExisting] = useState(false)
  const [archived, setArchived] = useState(subject?.isArchived ?? false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const colors = SUBJECT_COLORS.some((c) => c.value === color) ? SUBJECT_COLORS : [...SUBJECT_COLORS, { value: color, label: 'Couleur actuelle' }]

  async function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = subjectSchema.safeParse({ name, category, color, targetAverage: parseNumber(target), defaultCoefficient: parseNumber(defaultCoef), isArchived: archived })
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      return
    }
    setErrors({})
    setSaving(true)
    const coef = parsed.data.defaultCoefficient ?? null
    const err = await run(async () => {
      if (!subject) return void (await storage.createSubject(parsed.data))
      await storage.updateSubject(subject.id, parsed.data)
      if (applyToExisting && coef !== null && data) {
        for (const ev of data.evaluations.filter((x) => x.subjectId === subject.id && x.coefficient !== coef)) {
          await storage.updateEvaluation(ev.id, { coefficient: coef })
        }
      }
    })
    setSaving(false)
    if (err) setSubmitError(err)
    else onClose()
  }

  return (
    <Modal open title={subject ? 'Modifier la matière' : 'Nouvelle matière'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Nom" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} required autoFocus />
        <Select
          label="Catégorie"
          value={category}
          onChange={(e) => setCategory(e.target.value as SubjectCategory)}
          options={optionsOf(CATEGORY_LABELS)}
          error={errors.category}
        />
        <fieldset>
          <legend className="block text-sm font-medium text-text-secondary mb-2">Couleur</legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((c) => (
              <label key={c.value} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="color"
                  value={c.value}
                  checked={color === c.value}
                  onChange={() => setColor(c.value)}
                  className="peer sr-only"
                />
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-transparent text-bg font-bold peer-checked:border-text peer-focus-visible:ring-2 peer-focus-visible:ring-accent"
                  style={{ backgroundColor: c.value }}
                  title={c.label}
                >
                  {color === c.value ? '✓' : ''}
                </span>
                <span className="sr-only">{c.label}</span>
              </label>
            ))}
          </div>
          {errors.color && <p className="mt-1 text-sm text-error" role="alert">{errors.color}</p>}
        </fieldset>
        <Input
          label="Objectif de moyenne (sur 20, facultatif)"
          inputMode="decimal"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          error={errors.targetAverage}
          placeholder="ex. 15"
        />
        <Input
          label="Coefficient habituel des notes (facultatif)"
          inputMode="decimal"
          value={defaultCoef}
          onChange={(e) => setDefaultCoef(e.target.value)}
          error={errors.defaultCoefficient}
          placeholder="ex. 3"
        />
        {subject && defaultCoef.trim() !== '' && (
          <label className="flex items-center gap-2 text-sm text-text">
            <input type="checkbox" checked={applyToExisting} onChange={(e) => setApplyToExisting(e.target.checked)} />
            Appliquer aussi aux notes déjà saisies de cette matière
          </label>
        )}
        {subject && (
          <label className="flex items-center gap-2 text-sm text-text">
            <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
            Matière archivée (masquée du dashboard et des moyennes)
          </label>
        )}
        {submitError && <Alert tone="error">{submitError}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={saving}>{subject ? 'Enregistrer' : 'Créer'}</Button>
        </div>
      </form>
    </Modal>
  )
}
