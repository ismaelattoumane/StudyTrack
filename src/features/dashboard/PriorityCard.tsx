import { Link } from 'react-router-dom'
import { useAppData } from '../../hooks/useAppData'
import { useStudy } from '../../hooks/useStudy'
import { dueCards } from '../../services/flashcards'
import { pickPriority } from '../../services/priority'
import { currentMoment } from '../planning/planningActions'

/** La seule chose à faire en premier, en grand. */
export function PriorityCard({ average }: { average: string }) {
  const { data } = useAppData()
  const { study } = useStudy()
  if (!data) return null
  const now = currentMoment()
  const p = pickPriority({ subjects: data.subjects, evaluations: data.evaluations, chapters: data.chapters, exams: data.planner.exams, planItems: data.planner.planItems, dueCards: study ? dueCards(study.decks, now.date).length : 0 }, now.date, now.minutes)
  return (
    <div className="gradient-fun rounded-3xl p-5 text-bg">
      <p className="text-sm font-bold uppercase tracking-wide opacity-80">Ta priorité</p>
      <p className="mt-1 text-3xl leading-tight font-extrabold">
        <span aria-hidden="true">{p.emoji}</span> {p.title}
      </p>
      {p.detail && <p className="mt-1 text-base font-medium opacity-80">{p.detail}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Link to={p.to} className="inline-flex min-h-11 items-center rounded-xl bg-bg px-5 text-base font-bold text-text focus:outline-none focus:ring-2 focus:ring-text">
          C’est parti →
        </Link>
        <p className="text-right">
          <span className="block text-3xl font-extrabold">{average}</span>
          <span className="text-xs font-semibold opacity-80">moyenne générale</span>
        </p>
      </div>
    </div>
  )
}
