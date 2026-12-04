import { useEffect } from 'react'
import { useAppData } from './useAppData'
import { storage } from '../services/storageFactory'
import { autoPlan } from '../features/planning/autoPlan'
import { currentMoment } from '../features/planning/planningActions'

/** À l'ouverture (et au retour sur l'appli), place ou replace tout seul les séances de révision. */
export function useAutoPlan(): void {
  const { data, run } = useAppData()
  useEffect(() => {
    if (!data) return
    const check = () => {
      const res = autoPlan(data.planner, data.chapters, data.notions, currentMoment())
      if (res.changed) void run(() => storage.savePlanner(res.planner))
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [data, run])
}
