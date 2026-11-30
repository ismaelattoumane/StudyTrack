import { useState, type FormEvent } from 'react'
import { Alert, Button, Input, Modal, Select, Textarea } from '../../components/ui'
import { storage } from '../../services/storageFactory'
import { notionSchema } from '../../types/schemas'
import type { Chapter, MasteryLevel, Notion } from '../../types'
import { useAppData } from '../../hooks/useAppData'
import { MASTERY_LABELS, optionsOf } from '../../utils/labels'
import { emptyToNull, fieldErrors, type FieldErrors } from '../../utils/forms'

interface Props {
  /** Chapitres de la matière : la notion doit appartenir à l'un d'eux. */
  chapters: Chapter[]
  /** null = création. */
  notion: Notion | null
  defaultChapterId?: string
  onClose: () => void
}

export function NotionFormModal({ chapters, notion, defaultChapterId, onClose }: Props) {
  const { run } = useAppData()
  const [chapterId, setChapterId] = useState(notion?.chapterId ?? defaultChapterId ?? chapters[0]?.id ?? '')
  const [title, setTitle] = useState(notion?.title ?? '')
  const [description, setDescription] = useState(notion?.description ?? '')
  const [masteryLevel, setMasteryLevel] = useState<MasteryLevel>(notion?.masteryLevel ?? 'not_studied')
  const [lastReviewedAt, setLastReviewedAt] = useState(notion?.lastReviewedAt ? notion.lastReviewedAt.slice(0, 10) : '')
  const [comment, setComment] = useState(notion?.comment ?? '')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = notionSchema.safeParse({
      chapterId,
      title,
      description: emptyToNull(description),
      masteryLevel,
      lastReviewedAt: emptyToNull(lastReviewedAt),
      comment: emptyToNull(comment),
    })
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      return
    }
    setErrors({})
    setSaving(true)
    const err = await run(() => (notion ? storage.updateNotion(notion.id, parsed.data) : storage.createNotion(parsed.data)))
    setSaving(false)
    if (err) setSubmitError(err)
    else onClose()
  }

  return (
    <Modal open title={notion ? 'Modifier la notion' : 'Nouvelle notion'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Select label="Chapitre" value={chapterId} onChange={(e) => setChapterId(e.target.value)} options={chapters.map((c) => ({ value: c.id, label: c.title }))} error={errors.chapterId} />
        <Input label="Titre" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} required autoFocus />
        <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Niveau de maîtrise" value={masteryLevel} onChange={(e) => setMasteryLevel(e.target.value as MasteryLevel)} options={optionsOf(MASTERY_LABELS)} error={errors.masteryLevel} />
          <Input label="Dernière révision" type="date" value={lastReviewedAt} onChange={(e) => setLastReviewedAt(e.target.value)} error={errors.lastReviewedAt} />
        </div>
        <Textarea label="Commentaire personnel" value={comment} onChange={(e) => setComment(e.target.value)} />
        {submitError && <Alert tone="error">{submitError}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={saving}>{notion ? 'Enregistrer' : 'Ajouter'}</Button>
        </div>
      </form>
    </Modal>
  )
}
