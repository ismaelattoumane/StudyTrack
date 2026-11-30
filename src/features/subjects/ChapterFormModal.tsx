import { useState, type FormEvent } from 'react'
import { Alert, Button, Input, Modal, Select, Textarea } from '../../components/ui'
import { storage } from '../../services/storageFactory'
import { chapterSchema } from '../../types/schemas'
import type { Chapter, ChapterStatus, Subject } from '../../types'
import { useAppData } from '../../hooks/useAppData'
import { CHAPTER_STATUS_LABELS, optionsOf } from '../../utils/labels'
import { emptyToNull, fieldErrors, type FieldErrors } from '../../utils/forms'

interface Props {
  subject: Subject
  /** null = création. */
  chapter: Chapter | null
  onClose: () => void
}

export function ChapterFormModal({ subject, chapter, onClose }: Props) {
  const { run } = useAppData()
  const [title, setTitle] = useState(chapter?.title ?? '')
  const [description, setDescription] = useState(chapter?.description ?? '')
  const [status, setStatus] = useState<ChapterStatus>(chapter?.status ?? 'not_started')
  const [startDate, setStartDate] = useState(chapter?.startDate ?? '')
  const [endDate, setEndDate] = useState(chapter?.endDate ?? '')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = chapterSchema.safeParse({
      subjectId: subject.id,
      title,
      description: emptyToNull(description),
      status,
      startDate: emptyToNull(startDate),
      endDate: emptyToNull(endDate),
    })
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      return
    }
    if (parsed.data.startDate && parsed.data.endDate && parsed.data.endDate < parsed.data.startDate) {
      setErrors({ endDate: 'La date de fin doit être postérieure à la date de début' })
      return
    }
    setErrors({})
    setSaving(true)
    const err = await run(() => (chapter ? storage.updateChapter(chapter.id, parsed.data) : storage.createChapter(parsed.data)))
    setSaving(false)
    if (err) setSubmitError(err)
    else onClose()
  }

  return (
    <Modal open title={chapter ? 'Modifier le chapitre' : 'Nouveau chapitre'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Titre" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} required autoFocus />
        <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} />
        <Select label="Statut" value={status} onChange={(e) => setStatus(e.target.value as ChapterStatus)} options={optionsOf(CHAPTER_STATUS_LABELS)} error={errors.status} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Date de début" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} error={errors.startDate} />
          <Input label="Date de fin" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} error={errors.endDate} />
        </div>
        {submitError && <Alert tone="error">{submitError}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={saving}>{chapter ? 'Enregistrer' : 'Ajouter'}</Button>
        </div>
      </form>
    </Modal>
  )
}
