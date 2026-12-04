import { useState, type FormEvent } from 'react'
import { Alert, Button, Modal, Select, Textarea } from '../../components/ui'
import { useStudy } from '../../hooks/useStudy'
import { CAUSE_LABELS, createMistake, validateMistake } from '../../services/mistakes'
import type { MistakeCause } from '../../types/study'
import { currentMoment } from '../planning/planningActions'

interface Props {
  subjectId?: string
  evaluationId?: string | null
  chapterId?: string | null
  /** Pré-remplissage (ex. titre de l'évaluation). */
  hint?: string
  onClose: () => void
}

/** Note une erreur : ce qui a été raté, pourquoi, et la bonne méthode. */
export function MistakeFormModal({ subjectId, evaluationId = null, chapterId = null, hint = '', onClose }: Props) {
  const { data, mutate } = useStudy()
  const subjects = (data?.subjects ?? []).filter((s) => !s.isArchived)
  const [sid, setSid] = useState(subjectId ?? subjects[0]?.id ?? '')
  const [cid, setCid] = useState(chapterId ?? '')
  const [what, setWhat] = useState(hint)
  const [cause, setCause] = useState<MistakeCause>('course')
  const [fix, setFix] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const chapters = (data?.chapters ?? []).filter((c) => c.subjectId === sid)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const problem = validateMistake({ subjectId: sid, what })
    if (problem) return setError(problem)
    setSaving(true)
    const m = createMistake({ subjectId: sid, chapterId: cid || null, evaluationId, what, cause, fix }, currentMoment().date, crypto.randomUUID())
    const err = await mutate((s) => ({ ...s, mistakes: [m, ...s.mistakes] }))
    setSaving(false)
    if (err) setError(err)
    else onClose()
  }

  return (
    <Modal open title="📓 Noter une erreur" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Select
          label="Matière"
          value={sid}
          onChange={(e) => {
            setSid(e.target.value)
            setCid('')
          }}
          options={subjects.map((s) => ({ value: s.id, label: s.name }))}
        />
        {chapters.length > 0 && (
          <Select label="Chapitre (facultatif)" value={cid} onChange={(e) => setCid(e.target.value)} options={[{ value: '', label: '—' }, ...chapters.map((c) => ({ value: c.id, label: c.title }))]} />
        )}
        <Textarea label="Ce que j’ai raté" value={what} onChange={(e) => setWhat(e.target.value)} rows={3} placeholder="ex. dériver ln(u)" required />
        <Select label="Pourquoi ?" value={cause} onChange={(e) => setCause(e.target.value as MistakeCause)} options={(Object.keys(CAUSE_LABELS) as MistakeCause[]).map((c) => ({ value: c, label: CAUSE_LABELS[c] }))} />
        <Textarea label="La bonne méthode (facultatif)" value={fix} onChange={(e) => setFix(e.target.value)} rows={3} placeholder="ex. (ln u)′ = u′/u" />
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={saving}>Enregistrer</Button>
        </div>
      </form>
    </Modal>
  )
}

