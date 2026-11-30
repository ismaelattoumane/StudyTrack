import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cleanPlanner, emptyPlanner } from '../../services/planner'
import { storage } from '../../services/storageFactory'
import { errorMessage } from '../../utils/forms'
import { AppDataContext, type AppData } from './appDataContext'

async function loadAll(): Promise<AppData> {
  const [subjects, evaluations, chapters, notions, revisionSessions, objectives, settings, savedPlanner] = await Promise.all([
    storage.getSubjects(),
    storage.getEvaluations(),
    storage.getChapters(),
    storage.getNotions(),
    storage.getRevisionSessions(),
    storage.getObjectives(),
    storage.getSettings(),
    storage.getPlanner(),
  ])
  // Les éléments du planning qui pointent vers du contenu supprimé sont écartés à la lecture.
  const planner = cleanPlanner(savedPlanner ?? emptyPlanner(), {
    subjects: new Set(subjects.map((s) => s.id)),
    chapters: new Set(chapters.map((c) => c.id)),
    notions: new Set(notions.map((n) => n.id)),
  })
  return { subjects, evaluations, chapters, notions, revisionSessions, objectives, settings, planner }
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    loadAll().then(
      (d) => {
        if (!active) return
        setData(d)
        setError(null)
      },
      (e: unknown) => {
        if (active) setError(`Erreur de stockage : ${errorMessage(e)}`)
      }
    )
    return () => {
      active = false
    }
  }, [])

  const refresh = useCallback(async () => {
    try {
      setData(await loadAll())
      setError(null)
    } catch (e) {
      setError(`Erreur de stockage : ${errorMessage(e)}`)
    }
  }, [])

  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      try {
        await action()
      } catch (e) {
        return errorMessage(e)
      }
      await refresh()
      return null
    },
    [refresh]
  )

  const value = useMemo(() => ({ data, error, refresh, run }), [data, error, refresh, run])
  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}
