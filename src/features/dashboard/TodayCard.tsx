import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, SubjectChip } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { daysBetween } from '../../services/calculations'
import { formatDay } from '../../utils/format'
import { currentMoment } from '../planning/planningActions'

function dayLabel(n: number | null): string {
  if (n === null) return ''
  if (n <= 0) return 'Aujourd’hui'
  if (n === 1) return 'Demain'
  return `Dans ${n} jours`
}

/** Bloc de l'accueil : l'essentiel à faire, sans rien d'autre. */
export function TodayCard() {
  const { data } = useAppData()
  const [now] = useState(() => currentMoment())
  if (!data) return null
  const subject = new Map(data.subjects.map((s) => [s.id, s]))
  const chapterTitle = new Map(data.chapters.map((c) => [c.id, c.title]))

  const exam = [...data.planner.exams].filter((e) => e.date >= now.date).sort((a, b) => a.date.localeCompare(b.date))[0]
  const todays = data.planner.planItems
    .filter((i) => i.date === now.date && i.status !== 'done')
    .sort((a, b) => a.start.localeCompare(b.start))
  const toReview = data.chapters.filter((c) => c.status === 'to_review' && !subject.get(c.subjectId)?.isArchived).length

  return (
    <Card>
      <h2 className="mb-3 text-xl font-bold">🎯 À faire maintenant</h2>
      <ul className="space-y-3">
        {todays.length === 0 && <li className="text-text-secondary">Aucune révision prévue aujourd’hui 🎉</li>}
        {todays.map((i) => {
          const ex = data.planner.exams.find((e) => e.id === i.examId)
          const s = ex ? subject.get(ex.subjectId) : undefined
          return (
            <li key={i.id} className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{i.start}</span>
              {s && <SubjectChip name={s.name} color={s.color} />}
              <span>{i.recap ? 'Synthèse' : (i.chapterId ? chapterTitle.get(i.chapterId) : null) ?? 'Révision'}</span>
            </li>
          )
        })}
        {exam && (
          <li className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <span className="font-semibold">📌 {dayLabel(daysBetween(now.date, exam.date))}</span>
            {subject.get(exam.subjectId) && <SubjectChip name={subject.get(exam.subjectId)!.name} color={subject.get(exam.subjectId)!.color} />}
            <span>{exam.title}</span>
            <span className="text-sm text-text-secondary">({formatDay(exam.date)})</span>
          </li>
        )}
        {toReview > 0 && (
          <li className="border-t border-border pt-3">
            <Link to="/revisions" className="font-semibold text-accent underline">🔁 {toReview} chapitre{toReview > 1 ? 's' : ''} à revoir</Link>
          </li>
        )}
      </ul>
    </Card>
  )
}
