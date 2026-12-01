import { subjectCardStyle } from '../../utils/colors'
import { useState } from 'react'
import { Badge, Card, EmptyState } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { addDays, weekdayOf } from '../../services/planner'
import { formatDay } from '../../utils/format'
import { PLAN_STATUS_LABELS } from '../../utils/labels'
import { currentMoment } from './planningActions'

const HORIZON_DAYS = 14

/** Vue chronologique des 14 prochains jours : cours, séances de révision et évaluations. */
export function AgendaTab() {
  const { data } = useAppData()
  const [now] = useState(() => currentMoment())
  if (!data) return null
  const { planner } = data
  const chapterTitle = new Map(data.chapters.map((c) => [c.id, c.title]))
  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]))
  const subjectColor = new Map(data.subjects.map((s) => [s.id, s.color]))
  const examById = new Map(planner.exams.map((e) => [e.id, e]))

  const days = Array.from({ length: HORIZON_DAYS }, (_, i) => addDays(now.date, i))
  const rows = days
    .map((date) => {
      const entries = [
        ...planner.schedule.filter((s) => s.weekday === weekdayOf(date)).map((s) => ({ key: `c-${s.id}`, start: s.start, text: `${s.start}–${s.end} · ${s.label}`, kind: 'class' as const, color: undefined as string | undefined })),
        ...planner.planItems
          .filter((i) => i.date === date)
          .map((i) => {
            const ex = examById.get(i.examId)
            const what = i.recap ? 'Synthèse' : (i.chapterId ? chapterTitle.get(i.chapterId) : null) ?? 'Révision'
            return { key: `r-${i.id}`, start: i.start, text: `${i.start}–${i.end} · ${what}${ex ? ` (${ex.title}, ${subjectName.get(ex.subjectId) ?? '—'})` : ''}`, kind: i.status, color: ex ? subjectColor.get(ex.subjectId) : undefined } as const
          }),
        ...planner.exams.filter((e) => e.date === date).map((e) => ({ key: `e-${e.id}`, start: '00:00', text: `Évaluation : ${e.title} (${subjectName.get(e.subjectId) ?? '—'})`, kind: 'exam' as const, color: subjectColor.get(e.subjectId) })),
      ].sort((a, b) => a.start.localeCompare(b.start))
      return { date, entries }
    })
    .filter((r) => r.entries.some((e) => e.kind !== 'class') || false)

  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState title="Rien de prévu dans les 14 prochains jours" description="Ajoutez une évaluation à venir pour obtenir des séances de révision." />
      </Card>
    )
  }

  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.date}>
          <Card>
            <h2 className="font-medium capitalize">{formatDay(r.date)}</h2>
            <ul className="mt-2 space-y-2 text-base">
              {r.entries.map((e) => (
                <li
                  key={e.key}
                  className={`flex flex-wrap items-center gap-2 rounded-md px-3 py-2 ${e.kind === 'class' ? 'text-text-secondary' : ''}`}
                  style={e.color ? subjectCardStyle(e.color) : undefined}
                >
                  <span>{e.text}</span>
                  {(e.kind === 'proposed' || e.kind === 'accepted' || e.kind === 'done') && (
                    <Badge variant={e.kind === 'proposed' ? 'warning' : e.kind === 'accepted' ? 'accent' : 'success'}>{PLAN_STATUS_LABELS[e.kind]}</Badge>
                  )}
                  {e.kind === 'exam' && <Badge variant="error">Évaluation</Badge>}
                </li>
              ))}
            </ul>
          </Card>
        </li>
      ))}
    </ul>
  )
}
