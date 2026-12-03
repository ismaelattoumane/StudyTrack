import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, SubjectChip, SwipeRow } from '../../components/ui'
import { storage } from '../../services/storageFactory'
import { useAppData } from '../../hooks/useAppData'
import { daysBetween } from '../../services/calculations'
import { formatDay } from '../../utils/format'
import { computeStreak, examsSoon } from '../../services/streak'
import { parseTime } from '../../services/planner'
import { startFocus } from '../../services/focus'
import { notificationsSupported } from '../../hooks/useReminders'
import { currentMoment, setItemStatus } from '../planning/planningActions'

function dayLabel(n: number | null): string {
  if (n === null) return ''
  if (n <= 0) return 'Aujourd’hui'
  if (n === 1) return 'Demain'
  return `Dans ${n} jours`
}

/** Bloc de l'accueil : l'essentiel à faire, sans rien d'autre. */
export function TodayCard() {
  const { data, run } = useAppData()
  const [now] = useState(() => currentMoment())
  const [permission, setPermission] = useState<string>(() => (notificationsSupported() ? Notification.permission : 'unsupported'))
  if (!data) return null
  const subject = new Map(data.subjects.map((s) => [s.id, s]))
  const chapterTitle = new Map(data.chapters.map((c) => [c.id, c.title]))

  const exam = [...data.planner.exams].filter((e) => e.date >= now.date).sort((a, b) => a.date.localeCompare(b.date))[0]
  const todays = data.planner.planItems
    .filter((i) => i.date === now.date && i.status !== 'done')
    .sort((a, b) => a.start.localeCompare(b.start))
  const doneDates = [...data.revisionSessions.map((r) => r.date), ...data.planner.planItems.filter((i) => i.status === 'done').map((i) => i.date)]
  const streak = computeStreak(doneDates, now.date)
  const soon = examsSoon(data.planner.exams, now.date, 3)
  const toReview = data.chapters.filter((c) => c.status === 'to_review' && !subject.get(c.subjectId)?.isArchived).length

  return (
    <Card>
      <h2 className="mb-3 text-xl font-bold">🎯 À faire maintenant</h2>
      <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-lg font-semibold">
        <span>🔥 {streak.current} jour{streak.current > 1 ? 's' : ''} d’affilée</span>
        <span className={streak.doneToday ? 'text-success' : 'text-warning'}>{streak.doneToday ? '✅ Révision du jour faite' : '⏳ Pas encore révisé aujourd’hui'}</span>
        {streak.best > streak.current && <span className="text-sm font-normal text-text-secondary">Record : {streak.best}</span>}
      </p>
      {soon.length > 0 && (
        <p className="mb-3 rounded-md border border-warning px-3 py-2 text-warning" role="status">
          ⚠️ {soon[0].title} {soon[0].inDays === 0 ? 'c’est aujourd’hui' : soon[0].inDays === 1 ? 'c’est demain' : `dans ${soon[0].inDays} jours`}
        </p>
      )}
      <ul className="space-y-3">
        {todays.length === 0 && <li className="text-text-secondary">Aucune révision prévue aujourd’hui 🎉</li>}
        {todays.length > 0 && <li className="text-xs text-text-secondary">↔️ Glisse une séance vers la droite pour la valider</li>}
        {todays.map((i) => {
          const ex = data.planner.exams.find((e) => e.id === i.examId)
          const s = ex ? subject.get(ex.subjectId) : undefined
          return (
            <li key={i.id}>
              <SwipeRow
                label="Fait"
                onDone={() =>
                  void run(async () => {
                    const p = await storage.getPlanner()
                    if (p) await storage.savePlanner(setItemStatus(p, [i.id], 'done'))
                  })
                }
              >
              <div className="flex flex-wrap items-center gap-2 py-1">
              <span className="font-semibold">{i.start}</span>
              {s && <SubjectChip name={s.name} color={s.color} />}
              <span>{i.recap ? 'Synthèse' : (i.chapterId ? chapterTitle.get(i.chapterId) : null) ?? 'Révision'}</span>
              {s && ex && (
                <button
                  type="button"
                  className="gradient-fun pop min-h-11 rounded-xl px-4 text-sm font-bold text-bg focus:outline-none focus:ring-2 focus:ring-accent"
                  onClick={() => {
                    const a = parseTime(i.start)
                    const b = parseTime(i.end)
                    startFocus({
                      itemId: i.id,
                      subjectId: s.id,
                      chapterId: i.chapterId,
                      label: `${s.name} · ${i.recap ? 'Synthèse' : (i.chapterId ? chapterTitle.get(i.chapterId) : null) ?? 'Révision'}`,
                      color: s.color,
                      startedAt: Date.now(),
                      plannedMinutes: a !== null && b !== null && b > a ? b - a : 30,
                    })
                  }}
                >
                  ▶️ Commencer
                </button>
              )}
              </div>
              </SwipeRow>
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
      {permission === 'default' && (
        <button
          type="button"
          className="mt-4 min-h-11 rounded-md border border-border px-4 text-sm font-semibold hover:bg-interactive focus:outline-none focus:ring-2 focus:ring-accent"
          onClick={() => void Notification.requestPermission().then(setPermission)}
        >
          🔔 Activer les rappels d’évaluation
        </button>
      )}
    </Card>
  )
}
