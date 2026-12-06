import { useState } from 'react'
import { Button, Card, Select } from '../../components/ui'
import { startFocus } from '../../services/focus'
import type { Chapter, Subject } from '../../types'

const PRESETS = [15, 25, 45, 60]

interface Props {
  subjects: Subject[]
  chapters: Chapter[]
}

/** Séance libre : on choisit matière, chapitre et durée, puis le minuteur plein écran démarre tout de suite (sans passer par une évaluation). */
export function FreeSession({ subjects, chapters }: Props) {
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '')
  const [chapterId, setChapterId] = useState('')
  const [minutes, setMinutes] = useState(25)

  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0]
  const subjectChapters = chapters.filter((c) => c.subjectId === subject?.id)
  const chapter = subjectChapters.find((c) => c.id === chapterId)

  function start() {
    if (!subject) return
    startFocus({
      itemId: '',
      subjectId: subject.id,
      chapterId: chapter?.id ?? null,
      label: chapter ? `${subject.name} · ${chapter.title}` : subject.name,
      color: subject.color,
      startedAt: Date.now(),
      plannedMinutes: minutes,
    })
  }

  return (
    <Card>
      <h2 className="font-medium">⏱️ Réviser maintenant</h2>
      <p className="mt-1 text-sm text-text-secondary">Lance une séance tout de suite : minuteur plein écran avec fond sonore. Elle est enregistrée à la fin.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select label="Matière" value={subject?.id ?? ''} onChange={(e) => { setSubjectId(e.target.value); setChapterId('') }} options={subjects.map((s) => ({ value: s.id, label: s.name }))} />
        <Select label="Chapitre (facultatif)" value={chapter?.id ?? ''} onChange={(e) => setChapterId(e.target.value)} options={[{ value: '', label: '—' }, ...subjectChapters.map((c) => ({ value: c.id, label: c.title }))]} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Durée">
        {PRESETS.map((p) => (
          <Button key={p} size="sm" variant={minutes === p ? 'primary' : 'secondary'} onClick={() => setMinutes(p)}>{p} min</Button>
        ))}
        <Button onClick={start} disabled={!subject}>▶️ Commencer</Button>
      </div>
    </Card>
  )
}
