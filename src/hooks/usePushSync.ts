import { useEffect } from 'react'
import { useAppData } from './useAppData'
import { buildReminders } from '../services/pushReminders'
import { pushEnabled, syncReminders } from '../services/pushClient'

/** Garde la liste des rappels du serveur à jour quand les évaluations ou séances changent. */
export function usePushSync(): void {
  const { data } = useAppData()
  useEffect(() => {
    if (!data || !pushEnabled()) return
    const timer = setTimeout(() => {
      void syncReminders(buildReminders({ subjects: data.subjects, chapters: data.chapters, exams: data.planner.exams, planItems: data.planner.planItems }, new Date()))
    }, 2000)
    return () => clearTimeout(timer)
  }, [data])
}
