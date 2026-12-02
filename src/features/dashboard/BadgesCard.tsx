import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, ProgressBar } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { computeBadges } from '../../services/badges'
import { currentMoment } from '../planning/planningActions'

/** Niveau, XP et prochain badge à portée de main. */
export function BadgesCard() {
  const { data } = useAppData()
  const [today] = useState(() => currentMoment().date)
  if (!data) return null
  const r = computeBadges(data, today)
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">🏆 Niveau {r.level.level}</h2>
        <Link to="/badges" className="text-sm font-semibold text-accent underline">{r.earnedCount} / {r.badges.length} badges</Link>
      </div>
      <div className="mt-3">
        <ProgressBar value={Math.round(r.level.progress * 100)} label={`${r.level.xp} XP · niveau ${r.level.level + 1} à ${r.level.nextAt}`} />
      </div>
      {r.next && (
        <p className="mt-3 text-base">
          Prochain badge : <strong>{r.next.emoji} {r.next.title}</strong> <span className="text-text-secondary">({r.next.hint})</span>
        </p>
      )}
    </Card>
  )
}
