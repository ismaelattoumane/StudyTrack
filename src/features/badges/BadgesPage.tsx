import { useState } from 'react'
import { Card, LoadingState, ProgressBar } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { computeBadges } from '../../services/badges'
import { currentMoment } from '../planning/planningActions'

export function BadgesPage() {
  const { data, error } = useAppData()
  const [today] = useState(() => currentMoment().date)
  if (!data) return <LoadingState error={error} />
  const r = computeBadges(data, today)

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">🏆 Mes badges</h1>

      <Card>
        <p className="text-2xl font-bold">Niveau {r.level.level} <span className="text-base font-normal text-text-secondary">· {r.level.xp} XP</span></p>
        <div className="mt-3">
          <ProgressBar value={Math.round(r.level.progress * 100)} label={`Vers le niveau ${r.level.level + 1} (${r.level.nextAt} XP)`} />
        </div>
        <p className="mt-3 text-sm text-text-secondary">
          Tu gagnes des XP en révisant (1 par minute, +20 par séance), en saisissant des notes (+10), en finissant les séances du planning (+15) et en maîtrisant des chapitres (+30).
        </p>
      </Card>

      <p className="text-lg font-semibold">{r.earnedCount} / {r.badges.length} badges débloqués</p>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {r.badges.map((b) => (
          <li key={b.id}>
            <Card>
              <div className={`flex items-center gap-3 ${b.earned ? '' : 'opacity-60'}`}>
                <span className={`text-4xl ${b.earned ? '' : 'grayscale'}`} aria-hidden="true">{b.emoji}</span>
                <div className="min-w-0">
                  <p className="font-bold">{b.title} {b.earned && <span className="text-success">✓</span>}</p>
                  <p className="text-sm text-text-secondary">{b.hint}</p>
                </div>
              </div>
              {!b.earned && b.value > 0 && <div className="mt-3"><ProgressBar value={Math.round(b.progress * 100)} label={`Avancement : ${Math.round(b.value)} sur ${b.target}`} /></div>}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}
