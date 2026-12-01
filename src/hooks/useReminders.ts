import { useEffect } from 'react'
import { useAppData } from './useAppData'
import { examsSoon } from '../services/streak'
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
 * Rappels dans le navigateur : un par jour et par évaluation (aujourd'hui ou demain),
 * affichés quand l'application est ouverte ou revient au premier plan. Aucun serveur n'est utilisé.
 */
export function useReminders() {
  const { data } = useAppData()
  useEffect(() => {
    if (!data || !notificationsSupported()) return
    const check = () => {
      if (Notification.permission !== 'granted') return
      const { date } = currentMoment()
      const seen = readSeen().filter((k) => k.startsWith(date))
      const subject = new Map(data.subjects.map((s) => [s.id, s.name]))
      for (const e of examsSoon(data.planner.exams, date, 1)) {
        const k = `${date}|${e.id}`
        if (seen.includes(k)) continue
        seen.push(k)
        const when = e.inDays === 0 ? 'aujourd’hui' : 'demain'
        try {
          new Notification(`📌 ${e.title} ${when}`, { body: subject.get(e.subjectId) ?? '' })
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
