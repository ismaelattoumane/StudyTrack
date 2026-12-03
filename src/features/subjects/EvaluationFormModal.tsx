import { validateClassStats } from '../../services/classComparison'
import { useState, type FormEvent } from 'react'
import { Alert, Button, Input, Modal, Select, Textarea } from '../../components/ui'
import { storage } from '../../services/storageFactory'
import { normalizeScore } from '../../services/calculations'
import { evaluationSchema } from '../../types/schemas'
import type { Chapter, Evaluation, EvaluationType, Subject } from '../../types'
import { useAppData } from '../../hooks/useAppData'
import { EVALUATION_TYPE_LABELS, optionsOf } from '../../utils/labels'
import { emptyToNull, fieldErrors, parseNumber, todayDate, type FieldErrors } from '../../utils/forms'
import { formatNote } from '../../utils/format'

interface Props {
  subject: Subject
  /** Chapitres de cette matière, proposés pour rattacher l'évaluation. */
  chapters: Chapter[]
  /** null = création. */
  evaluation: Evaluation | null
  onClose: () => void
}

export function EvaluationFormModal({ subject, chapters, evaluation, onClose }: Props) {
  const { run } = useAppData()
  const [title, setTitle] = useState(evaluation?.title ?? '')
  const [score, setScore] = useState(evaluation && evaluation.score !== null ? String(evaluation.score) : '')
  const [maxScore, setMaxScore] = useState(String(evaluation?.maxScore ?? 20))
  const [coefficient, setCoefficient] = useState(String(evaluation?.coefficient ?? subject.defaultCoefficient ?? 1))
  const [type, setType] = useState<EvaluationType>(evaluation?.type ?? 'DS')
  const [date, setDate] = useState(evaluation?.date ?? todayDate())
  const [chapterId, setChapterId] = useState(evaluation?.chapterId ?? '')
  const [comment, setComment] = useState(evaluation?.comment ?? '')
  const [optional, setOptional] = useState(evaluation?.optional ?? false)
  const [classAvg, setClassAvg] = useState(evaluation?.classAverage != null ? String(evaluation.classAverage) : '')
  const [classMaxV, setClassMaxV] = useState(evaluation?.classMax != null ? String(evaluation.classMax) : '')
  const [classMinV, setClassMinV] = useState(evaluation?.classMin != null ? String(evaluation.classMin) : '')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const scoreValue = parseNumber(score)
  const maxValue = parseNumber(maxScore)
  const normalized = scoreValue !== null && maxValue !== null ? normalizeScore(scoreValue, maxValue) : null
  const scoreHint =
    normalized === null
      ? 'Laissez vide si la note n’est pas encore connue : l’évaluation ne comptera pas dans la moyenne.'
      : scoreValue !== null && maxValue !== null && scoreValue > maxValue
        ? `Soit ${formatNote(normalized)} / 20 (la note dépasse le barème : points bonus ?)`
        : `Soit ${formatNote(normalized)} / 20`

  async function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = evaluationSchema.safeParse({
      subjectId: subject.id,
      title,
      score: scoreValue,
      maxScore: maxValue,
      coefficient: parseNumber(coefficient),
      type,
      date,
      chapterId: chapterId === '' ? null : chapterId,
      comment: emptyToNull(comment),
      classAverage: parseNumber(classAvg),
      classMax: parseNumber(classMaxV),
      classMin: parseNumber(classMinV),
      optional,
    })
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      return
    }
    const statsProblem = validateClassStats({ classAverage: parsed.data.classAverage ?? null, classMax: parsed.data.classMax ?? null, classMin: parsed.data.classMin ?? null }, parsed.data.maxScore)
    if (statsProblem) {
      setErrors({ classAverage: statsProblem })
      return
    }
    setErrors({})
    setSaving(true)
    const err = await run(() => (evaluation ? storage.updateEvaluation(evaluation.id, parsed.data) : storage.createEvaluation(parsed.data)))
    setSaving(false)
    if (err) setSubmitError(err)
    else onClose()
  }

  return (
    <Modal open title={evaluation ? 'Modifier l’évaluation' : 'Nouvelle évaluation'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Nom" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} required autoFocus placeholder="ex. DS n°1 – Suites" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Note obtenue" inputMode="decimal" value={score} onChange={(e) => setScore(e.target.value)} error={errors.score} />
          <Input label="Note maximale (barème)" inputMode="decimal" value={maxScore} onChange={(e) => setMaxScore(e.target.value)} error={errors.maxScore} required />
          <Input label="Coefficient" inputMode="decimal" value={coefficient} onChange={(e) => setCoefficient(e.target.value)} error={errors.coefficient} required />
        </div>
        <p className="-mt-2 text-xs text-text-secondary">{scoreHint}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Type" value={type} onChange={(e) => setType(e.target.value as EvaluationType)} options={optionsOf(EVALUATION_TYPE_LABELS)} error={errors.type} />
          <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} required />
        </div>
        <Select
          label="Chapitre concerné"
          value={chapterId}
          onChange={(e) => setChapterId(e.target.value)}
          options={[{ value: '', label: 'Aucun chapitre' }, ...chapters.map((c) => ({ value: c.id, label: c.title }))]}
          error={errors.chapterId}
        />
        <label className="flex min-h-11 items-start gap-3 rounded-xl border border-border p-3">
          <input type="checkbox" checked={optional} onChange={(e) => setOptional(e.target.checked)} className="mt-1 h-5 w-5" />
          <span>
            <span className="font-semibold">⭐ Optionnelle (bonus)</span>
            <span className="block text-xs text-text-secondary">Compte seulement si elle fait monter la moyenne de la matière.</span>
          </span>
        </label>
        <details className="rounded-xl border border-border p-3" open={classAvg !== '' || classMaxV !== '' || classMinV !== ''}>
          <summary className="cursor-pointer font-semibold">📊 Stats de la classe (facultatif)</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <Input label="Moyenne classe" inputMode="decimal" value={classAvg} onChange={(e) => setClassAvg(e.target.value)} error={errors.classAverage} />
            <Input label="Meilleure note" inputMode="decimal" value={classMaxV} onChange={(e) => setClassMaxV(e.target.value)} error={errors.classMax} />
            <Input label="Moins bonne note" inputMode="decimal" value={classMinV} onChange={(e) => setClassMinV(e.target.value)} error={errors.classMin} />
          </div>
        </details>
        <Textarea label="Commentaire" value={comment} onChange={(e) => setComment(e.target.value)} />
        {submitError && <Alert tone="error">{submitError}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={saving}>{evaluation ? 'Enregistrer' : 'Ajouter'}</Button>
        </div>
      </form>
    </Modal>
  )
}
