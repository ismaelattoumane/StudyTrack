import type { Period, Settings } from '../types'
import { defaultPeriods, sortedPeriods } from '../services/report'

export const DASHBOARD_SECTIONS: { id: string; label: string }[] = [
  { id: 'ranking', label: 'Classement des matières' },
  { id: 'evolution', label: 'Évolution de la moyenne générale' },
  { id: 'bySubject', label: 'Évolution par matière' },
  { id: 'targets', label: 'Moyennes et objectifs' },
  { id: 'priorities', label: 'Matières prioritaires' },
  { id: 'recent', label: 'Dernières évaluations' },
  { id: 'chapters', label: 'Chapitres récents et à revoir' },
  { id: 'objectives', label: 'Prochains objectifs' },
]

export function defaultSettings(): Settings {
  return {
    theme: 'dark',
    schoolYear: '2026-2027',
    dashboardPreferences: {},
    calculationPreferences: { generalAverageMode: 'simple' },
  }
}

/** Réglages enregistrés, ou valeurs par défaut s'il n'y en a pas encore. */
export function resolveSettings(settings: Settings | null): Settings {
  return settings ?? defaultSettings()
}

export function getHiddenSections(settings: Settings): string[] {
  const v = settings.dashboardPreferences.hiddenSections
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

export function getLastExportAt(settings: Settings): string | null {
  const v = settings.dashboardPreferences.lastExportAt
  return typeof v === 'string' ? v : null
}

/** Périodes du bulletin (triées), ou périodes par défaut de l'année scolaire. */
export function getPeriods(settings: Settings): Period[] {
  return sortedPeriods(settings.calculationPreferences.periods ?? defaultPeriods(settings.schoolYear))
}
