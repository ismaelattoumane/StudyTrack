import { useState } from 'react'
import { LoadingState, Tabs } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { AgendaTab } from './AgendaTab'
import { ExamsTab } from './ExamsTab'
import { ScheduleTab } from './ScheduleTab'

type TabId = 'exams' | 'agenda' | 'schedule'

const TABS: { id: TabId; label: string }[] = [
  { id: 'exams', label: 'Évaluations à venir' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'schedule', label: 'Emploi du temps' },
]

export function PlanningPage() {
  const { data, error } = useAppData()
  const [tab, setTab] = useState<TabId>('exams')
  if (!data) return <LoadingState error={error} />
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Planning de révision</h1>
      <Tabs tabs={TABS} active={tab} onChange={setTab} ariaLabel="Sections du planning" />
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'exams' && <ExamsTab />}
        {tab === 'agenda' && <AgendaTab />}
        {tab === 'schedule' && <ScheduleTab />}
      </div>
    </div>
  )
}
