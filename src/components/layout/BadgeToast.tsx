import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AppData } from '../../app/providers/appDataContext'
import { computeBadges } from '../../services/badges'
import { currentMoment } from '../../features/planning/planningActions'

const KEY = 'studytrack.badges.seen'

function loadSeen(): string[] | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw === null) return null
    const v = JSON.parse(raw)
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : null
  } catch {
    return null
  }
}

/** Annonce les badges gagnés depuis la dernière visite. Au tout premier lancement, les badges déjà acquis ne sont pas annoncés. */
export function BadgeToast({ data }: { data: AppData }) {
  const [today] = useState(() => currentMoment().date)
  const earned = computeBadges(data, today).badges.filter((b) => b.earned)
  const [seen, setSeen] = useState<string[]>(() => loadSeen() ?? earned.map((b) => b.id))

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(seen))
    } catch {
      // stockage indisponible : on réannoncera au prochain lancement
    }
  }, [seen])

  const fresh = earned.filter((b) => !seen.includes(b.id))
  if (fresh.length === 0) return null
  const first = fresh[0]!

  return (
    <div className="fixed inset-x-4 top-4 z-[70] mx-auto max-w-md rounded-2xl border border-accent bg-card p-4 shadow-xl" role="status">
      <p className="text-lg font-bold">
        {first.emoji} Badge débloqué : {first.title} !
      </p>
      <p className="text-sm text-text-secondary">
        {first.hint}
        {fresh.length > 1 ? ` · +${fresh.length - 1} autre${fresh.length > 2 ? 's' : ''}` : ''}
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" className="gradient-fun min-h-11 rounded-xl px-4 text-sm font-bold text-bg focus:outline-none focus:ring-2 focus:ring-accent" onClick={() => setSeen([...seen, ...fresh.map((b) => b.id)])}>
          Super !
        </button>
        <Link to="/badges" className="flex min-h-11 items-center rounded-xl bg-interactive px-4 text-sm font-bold" onClick={() => setSeen([...seen, ...fresh.map((b) => b.id)])}>
          Voir mes badges
        </Link>
      </div>
    </div>
  )
}
