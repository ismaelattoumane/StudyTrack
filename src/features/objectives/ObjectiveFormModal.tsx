import { useState, type FormEvent } from 'react'
import { Alert, Button, Input, Modal, Select } from '../../components/ui'
import { storage } from '../../services/storageFactory'
import { objectiveSchema } from '../../types/schemas'
import type { Objective, ObjectiveType, Subject } from '../../types'
import { useAppData } from '../../hooks/useAppData'
import { OBJECTIVE_STATUS_LABELS, OBJECTIVE_TYPE_LABELS, OBJECTIVE_UNITS, optionsOf } from '../../utils/labels'
import { emptyToNull, fieldErrors, parseNumber, type FieldErrors } from '../../utils/forms'

interface Props {
  subjects: Subject[]
  /** null = création. */
  objective: Objective | null
  onClose: () => void
}

export function ObjectiveFormModal({ subjects, objective, onClose }: Props) {
  const { run } = useAppData()
  const [type, setType] = useState<ObjectiveType>(objective?.type ?? 'general_average')
  const [subjectId, setSubjectId] = useState(objective?.subjectId ?? '')
  const [target, setTarget] = useState(objective ? String(objective.targetValue) : '')
  const [deadline, setDeadline] = useState(objective?.deadline ?? '')
  const [status, setStatus] = useState<Objective['status']>(objective?.status ?? 'active')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const isAverage = type === 'general_average' || type === 'subject_average'
  const needsSubject = type === 'subject_average'
  const allowsSubject = type !== 'general_average'
  const max = isAverage ? 20 : 100

  async function submit(e: FormEvent) {
    e.preventDefault()
    const targetValue = parseNumber(target)
    const found: FieldErrors = {}
    if (needsSubject && subjectId === '') found.subjectId = 'Choisissez une matière'
    if (targetValue === null || Number.isNaN(targetValue)) found.targetValue = 'Valeur cible invalide'
    else if (targetValue < 0 || targetValue > max) found.targetValue = `La valeur cible doit être comprise entre 0 et ${max}`
    const parsed = objectiveSchema.safeParse({
      type,
      subjectId: allowsSubject && subjectId !== '' ? subjectId : null,
      targetValue,
      deadline: emptyToNull(deadline),
      status,
    })
    if (!parsed.success) Object.assign(found, { ...fieldErrors(parsed.error), ...found })
    if (Object.keys(found).length > 0 || !parsed.success) {
      setErrors(found)
      return
    }
    setErrors({})
    setSaving(true)
    const err = await run(() => (objective ? storage.updateObjective(objective.id, parsed.data) : storage.createObjective(parsed.data)))
    setSaving(false)
    if (err) setSubmitError(err)
    else onClose()
  }

  return (
    <Modal open title={objective ? 'Modifier l’objectif' : 'Nouvel objectif'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Select label="Type d’objectif" value={type} onChange={(e) => setType(e.target.value as ObjectiveType)} options={optionsOf(OBJECTIVE_TYPE_LABELS)} error={errors.type} />
        {allowsSubject && (
          <Select
            label={needsSubject ? 'Matière' : 'Matière (facultatif)'}
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            options={[{ value: '', label: needsSubject ? 'Choisir une matière' : 'Toutes les matières' }, ...subjects.map((s) => ({ value: s.id, label: s.name }))]}
            error={errors.subjectId}
          />
        )}
        <Input
          label={`Valeur cible (${OBJECTIVE_UNITS[type]})`}
          inputMode="decimal"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          error={errors.targetValue}
          hint={isAverage ? 'Une moyenne entre 0 et 20.' : 'Un pourcentage de chapitres entre 0 et 100.'}
          required
        />
        <Input label="Échéance (facultatif)" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} error={errors.deadline} />
        {objective && <Select label="Statut" value={status} onChange={(e) => setStatus(e.target.value as Objective['status'])} options={optionsOf(OBJECTIVE_STATUS_LABELS)} />}
        {submitError && <Alert tone="error">{submitError}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={saving}>{objective ? 'Enregistrer' : 'Créer'}</Button>
        </div>
      </form>
    </Modal>
  )
}
