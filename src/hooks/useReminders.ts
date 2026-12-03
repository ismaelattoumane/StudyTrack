import { useEffect } from 'react'
import { useAppData } from './useAppData'
import { computeAlerts } from '../services/alerts'
import { currentMoment } from '../features/planning/planningActions'

const KEY = 'studytrack.reminded'

function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function notificationsSupported(): boolean {
  return typeof Notification !== 'undefined'
}

/**
 * Rappels dans le navigateur : évaluation aujourd'hui/demain (une fois par jour) et note en baisse (une fois),
 * affichés quand l'application est ouverte ou revient au premier plan. Aucun serveur n'est utilisé.
 */
export function useReminders() {
  const { data } = useAppData()
  useEffect(() => {
    if (!data || !notificationsSupported()) return
    const check = () => {
      if (Notification.permission !== 'granted') return
      const { date } = currentMoment()
      const seen = readSeen().filter((k) => k.startsWith(date) || k.startsWith('drop|')).slice(-200)
      // contrôles proches (aujourd'hui / demain) et notes en baisse : une notification par alerte
      for (const a of computeAlerts(data.subjects, data.evaluations, data.planner.exams, date)) {
        if (a.kind === 'target' || (a.kind === 'exam' && !/(aujourd’hui|demain)$/.test(a.message))) continue
        const k = a.kind === 'drop' ? a.id : `${date}|${a.id}` // une baisse n'est annoncée qu'une fois
        if (seen.includes(k)) continue
        seen.push(k)
        try {
          new Notification(a.kind === 'drop' ? '📉 Note en baisse' : '📌 Évaluation proche', { body: a.message })
        } catch {
          /* notification refusée par le navigateur : on ignore */
        }
      }
      try {
        localStorage.setItem(KEY, JSON.stringify(seen))
      } catch {
        /* stockage indisponible */
      }
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [data])
}
