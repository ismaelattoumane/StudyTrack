import { useState, type FormEvent } from 'react'
import { Alert, Button, Input, Modal, Select, Textarea } from '../../components/ui'
import { storage } from '../../services/storageFactory'
import { revisionSessionSchema } from '../../types/schemas'
import type { Chapter, MasteryLevel, Subject } from '../../types'
import { useAppData } from '../../hooks/useAppData'
import { MASTERY_LABELS, optionsOf } from '../../utils/labels'
import { emptyToNull, fieldErrors, parseNumber, todayDate, type FieldErrors } from '../../utils/forms'

interface Props {
  /** Matières actives. */
  subjects: Subject[]
  chapters: Chapter[]
  defaultSubjectId?: string
  /** Durée préremplie (minutes), par exemple depuis le minuteur. */
  defaultDuration?: number
  onClose: () => void
}

const levelOptions = [{ value: '', label: 'Non renseignée' }, ...optionsOf(MASTERY_LABELS)]

export function RevisionFormModal({ subjects, chapters, defaultSubjectId, defaultDuration, onClose }: Props) {
  const { run } = useAppData()
  const [subjectId, setSubjectId] = useState(defaultSubjectId ?? subjects[0]?.id ?? '')
  const [chapterId, setChapterId] = useState('')
  const [date, setDate] = useState(todayDate())
  const [duration, setDuration] = useState(defaultDuration ? String(defaultDuration) : '')
  const [before, setBefore] = useState<MasteryLevel | ''>('')
  const [after, setAfter] = useState<MasteryLevel | ''>('')
  const [comment, setComment] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const subjectChapters = chapters.filter((c) => c.subjectId === subjectId)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = revisionSessionSchema.safeParse({
      subjectId,
      chapterId: chapterId === '' ? null : chapterId,
      date,
      duration: parseNumber(duration),
      comment: emptyToNull(comment),
      masteryBefore: before === '' ? null : before,
      masteryAfter: after === '' ? null : after,
    })
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      return
    }
    setErrors({})
    setSaving(true)
    const err = await run(() => storage.createRevisionSession(parsed.data))
    setSaving(false)
    if (err) setSubmitError(err)
    else onClose()
  }

  return (
    <Modal open title="Nouvelle séance de révision" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Select
          label="Matière"
          value={subjectId}
          onChange={(e) => {
            setSubjectId(e.target.value)
            setChapterId('')
          }}
          options={subjects.map((s) => ({ value: s.id, label: s.name }))}
          error={errors.subjectId}
        />
        <Select
          label="Chapitre (facultatif)"
          value={chapterId}
          onChange={(e) => setChapterId(e.target.value)}
          options={[{ value: '', label: 'Aucun chapitre précis' }, ...subjectChapters.map((c) => ({ value: c.id, label: c.title }))]}
          error={errors.chapterId}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} required />
          <Input label="Durée (minutes)" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} error={errors.duration} placeholder="ex. 45" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Maîtrise avant la séance" value={before} onChange={(e) => setBefore(e.target.value as MasteryLevel | '')} options={levelOptions} error={errors.masteryBefore} />
          <Select label="Maîtrise après la séance" value={after} onChange={(e) => setAfter(e.target.value as MasteryLevel | '')} options={levelOptions} error={errors.masteryAfter} />
        </div>
        <Textarea label="Commentaire" value={comment} onChange={(e) => setComment(e.target.value)} />
        {submitError && <Alert tone="error">{submitError}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={saving}>Enregistrer la séance</Button>
        </div>
      </form>
    </Modal>
  )
}
