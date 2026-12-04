import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { BottomNav } from './BottomNav'
import { QuickAdd } from './QuickAdd'
import { FocusOverlay } from './FocusOverlay'
import { BadgeToast } from './BadgeToast'
import { ConnectionToast } from './ConnectionToast'
import { Alert } from '../ui'
import { useAppData } from '../../hooks/useAppData'
import { useAutoSync } from '../../hooks/useSync'
import { useReminders } from '../../hooks/useReminders'
import { useTouchGestures } from '../../hooks/useTouchGestures'
import { useExtensionImport } from '../../hooks/useExtensionImport'
import { useAutoPlan } from '../../hooks/useAutoPlan'
import { usePushSync } from '../../hooks/usePushSync'
import { useLegacyDecks } from '../../hooks/useLegacyDecks'

export function AppLayout() {
  const { data, error } = useAppData()
  useAutoSync()
  useReminders()
  useTouchGestures()
  useExtensionImport()
  useAutoPlan()
  usePushSync()
  useLegacyDecks()
  return (
    <div className="flex min-h-screen bg-bg text-text">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-2 focus:text-bg"
      >
        Aller au contenu
      </a>
      <Sidebar />
      <main id="main" className="min-w-0 flex-1 p-4 pt-[calc(env(safe-area-inset-top)+4rem)] pb-32 md:ml-64 md:p-8 md:pb-8">
        {error && data && <Alert tone="error" className="mb-4">{error}</Alert>}
        <Outlet />
      </main>
      <BottomNav />
      <QuickAdd />
      <FocusOverlay />
      {data && <BadgeToast data={data} />}
      <ConnectionToast />
    </div>
  )
}
