import { Link } from 'react-router-dom'
import { Card } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { computeAlerts } from '../../services/alerts'
import { currentMoment } from '../planning/planningActions'

const STYLE = { bad: 'border-error text-error', warn: 'border-warning text-warning', info: 'border-accent text-accent' } as const
const ICON = { drop: '📉', exam: '📌', target: '🎯' } as const

/** Les 4 alertes les plus importantes (note en baisse, contrôle proche, objectif). Rien s'il n'y en a pas. */
export function AlertsCard() {
  const { data } = useAppData()
  if (!data) return null
  const alerts = computeAlerts(data.subjects, data.evaluations, data.planner.exams, currentMoment().date).slice(0, 4)
  if (alerts.length === 0) return null
  return (
    <Card>
      <h2 className="mb-3 text-xl font-bold">🔔 À surveiller</h2>
      <ul className="space-y-2">
        {alerts.map((a) => (
          <li key={a.id}>
            <Link to={`/subjects/${a.subjectId}`} className={`block rounded-xl border px-3 py-2 text-sm font-semibold ${STYLE[a.level]}`}>
              {ICON[a.kind]} {a.message}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
