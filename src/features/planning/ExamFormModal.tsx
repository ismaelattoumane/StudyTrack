import { useState, type FormEvent } from 'react'
import { Alert, Button, Input, Modal, Select } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { upcomingExamSchema } from '../../types/schemas'
import type { Subject } from '../../types'
import type { UpcomingExam } from '../../types/planner'
import { fieldErrors, todayDate, type FieldErrors } from '../../utils/forms'
import { currentMoment, regeneratePlan } from './planningActions'

interface Props {
  subjects: Subject[]
  /** null = nouvelle évaluation. */
  exam: UpcomingExam | null
  /** Appelé après enregistrement, avec les avertissements éventuels du planificateur. */
  onSaved: (warnings: string[]) => void
  onClose: () => void
}

export function ExamFormModal({ subjects, exam, onSaved, onClose }: Props) {
  const { data, run } = useAppData()
  const [subjectId, setSubjectId] = useState(exam?.subjectId ?? subjects[0]?.id ?? '')
  const [title, setTitle] = useState(exam?.title ?? '')
  const [date, setDate] = useState(exam?.date ?? todayDate())
  const [chapterIds, setChapterIds] = useState<string[]>(exam?.chapterIds ?? [])
  const [notionIds, setNotionIds] = useState<string[]>(exam?.notionIds ?? [])
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  if (!data) return null
  const chapters = data.chapters.filter((c) => c.subjectId === subjectId)
  const notions = data.notions.filter((n) => chapterIds.includes(n.chapterId))

  function toggle(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!data) return
    const candidate = { id: exam?.id ?? crypto.randomUUID(), subjectId, title, date, chapterIds, notionIds }
    const parsed = upcomingExamSchema.safeParse(candidate)
    const found: FieldErrors = parsed.success ? {} : fieldErrors(parsed.error)
    if (chapterIds.length === 0) found.chapterIds = 'Choisissez au moins un chapitre à réviser'
    if (Object.keys(found).length > 0 || !parsed.success) {
      setErrors(found)
      return
    }
    setErrors({})
    setSaving(true)
    const saved = parsed.data
    const others = data.planner.exams.filter((x) => x.id !== saved.id)
    const base = { ...data.planner, exams: [...others, saved] }
    // Nouvelle évaluation, ou chapitres / date modifiés : on (re)propose les séances.
    const changed = !exam || exam.date !== saved.date || exam.subjectId !== saved.subjectId || exam.chapterIds.join() !== saved.chapterIds.join() || exam.notionIds.join() !== saved.notionIds.join()
    let warnings: string[] = []
    let next = base
    if (changed) {
      const res = regeneratePlan(base, saved, data.chapters, data.notions, currentMoment())
      next = res.planner
      warnings = res.warnings
    }
    const err = await run(() => storage.savePlanner(next))
    setSaving(false)
    if (err) setSubmitError(err)
    else {
      onSaved(warnings)
      onClose()
    }
  }

  return (
    <Modal open title={exam ? 'Modifier l’évaluation' : 'Nouvelle évaluation à venir'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Select
          label="Matière"
          value={subjectId}
          onChange={(e) => {
            setSubjectId(e.target.value)
            setChapterIds([])
            setNotionIds([])
          }}
          options={subjects.map((s) => ({ value: s.id, label: s.name }))}
          error={errors.subjectId}
        />
        <Input label="Nom de l’évaluation" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder="ex. DS n°2" required />
        <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} required />

        <fieldset>
          <legend className="text-sm font-medium text-text-secondary mb-2">Chapitres au programme</legend>
          {chapters.length === 0 ? (
            <p className="text-sm text-text-secondary">Cette matière n’a pas encore de chapitre : ajoutez-en depuis la page de la matière.</p>
          ) : (
            <div className="space-y-1">
              {chapters.map((c) => (
                <label key={c.id} className="flex min-h-9 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={chapterIds.includes(c.id)}
                    onChange={() => {
                      const next = toggle(chapterIds, c.id)
                      setChapterIds(next)
                      // retire les notions des chapitres décochés
                      const keep = new Set(data.notions.filter((n) => next.includes(n.chapterId)).map((n) => n.id))
                      setNotionIds((ids) => ids.filter((id) => keep.has(id)))
                    }}
                  />
                  {c.title}
                </label>
              ))}
            </div>
          )}
          {errors.chapterIds && <p className="mt-1 text-sm text-error" role="alert">{errors.chapterIds}</p>}
        </fieldset>

        {notions.length > 0 && (
          <fieldset>
            <legend className="text-sm font-medium text-text-secondary mb-1">Notions à réviser</legend>
            <p className="mb-2 text-xs text-text-secondary">Ne cochez rien pour réviser toutes les notions des chapitres choisis.</p>
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {notions.map((n) => (
                <label key={n.id} className="flex min-h-9 items-center gap-2 text-sm">
                  <input type="checkbox" checked={notionIds.includes(n.id)} onChange={() => setNotionIds(toggle(notionIds, n.id))} />
                  {n.title}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <p className="text-xs text-text-secondary">Des séances de révision seront proposées automatiquement, en dehors de vos cours. Vous pourrez les accepter ou les modifier.</p>
        {submitError && <Alert tone="error">{submitError}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={saving}>{exam ? 'Enregistrer' : 'Ajouter et proposer un planning'}</Button>
        </div>
      </form>
    </Modal>
  )
}
