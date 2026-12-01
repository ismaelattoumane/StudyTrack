import { useEffect, useSyncExternalStore } from 'react'
import { useAppData } from './useAppData'
import { storage } from '../services/storageFactory'
import { syncNow } from '../services/sync/sync'
import { getSnapshot, loadConfig, subscribe } from '../services/sync/syncStore'

const AUTO_SYNC_DELAY_MS = 8000

export function useSyncStatus() {
  return useSyncExternalStore(subscribe, getSnapshot)
}

/**
 * Synchronisation automatique : au démarrage, au retour sur l'onglet, et quelques secondes après chaque modification.
 * Sans effet tant qu'aucun serveur n'est configuré. Un conflit stoppe la synchro automatique jusqu'à ce que l'utilisateur tranche.
 */
export function useAutoSync() {
  const { data, refresh } = useAppData()

  // au démarrage et au retour sur l'application
  useEffect(() => {
    const run = () => {
      if (loadConfig() && getSnapshot().status !== 'conflict') void syncNow(storage, refresh)
    }
    run()
    const onVisible = () => {
      if (document.visibilityState === 'visible') run()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  // après une modification des données
  useEffect(() => {
    if (!data) return
    const id = window.setTimeout(() => {
      // l'état est relu au moment de l'échéance : pas de boucle quand la synchro elle-même change l'état
      if (loadConfig() && getSnapshot().status !== 'conflict') void syncNow(storage, refresh)
    }, AUTO_SYNC_DELAY_MS)
    return () => window.clearTimeout(id)
  }, [data, refresh])
}
