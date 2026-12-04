import { useCallback } from 'react'
import { useAppData } from './useAppData'
import { storage } from '../services/storageFactory'
import { getStudy, updateStudy } from '../services/study'
import type { StudyData } from '../types/study'

/** Lecture et modification des données d'étude (erreurs, examens blancs, fiches), enregistrées avec le planning. */
export function useStudy() {
  const { data, run } = useAppData()
  const study: StudyData | null = data ? getStudy(data.planner) : null
  const mutate = useCallback(
    (fn: (s: StudyData) => StudyData): Promise<string | null> =>
      run(async () => {
        const current = (await storage.getPlanner()) ?? data?.planner
        if (current) await storage.savePlanner(updateStudy(current, fn))
      }),
    [run, data]
  )
  return { data, study, mutate }
}
