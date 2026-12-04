import { Link, Route, Routes } from 'react-router-dom'
import { AppLayout } from '../../components/layout/AppLayout'
import { DashboardPage } from '../../features/dashboard/DashboardPage'
import { SubjectsPage } from '../../features/subjects/SubjectsPage'
import { SubjectPage } from '../../features/subjects/SubjectPage'
import { RevisionsPage } from '../../features/revisions/RevisionsPage'
import { StatisticsPage } from '../../features/statistics/StatisticsPage'
import { ObjectivesPage } from '../../features/objectives/ObjectivesPage'
import { SettingsPage } from '../../features/settings/SettingsPage'
import { ReportPage } from '../../features/report/ReportPage'
import { BacPage } from '../../features/bac/BacPage'
import { PlanningPage } from '../../features/planning/PlanningPage'
import { AssistantPage } from '../../features/assistant/AssistantPage'
import { BadgesPage } from '../../features/badges/BadgesPage'
import { SearchPage } from '../../features/search/SearchPage'
import { MockExamPage } from '../../features/mock/MockExamPage'
import { CardsPage } from '../../features/cards/CardsPage'
import { MistakesPage } from '../../features/mistakes/MistakesPage'

function NotFound() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Page introuvable</h1>
      <p className="mt-2 text-text-secondary">
        <Link to="/" className="text-accent underline">Retour au dashboard</Link>
      </p>
    </div>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/subjects" element={<SubjectsPage />} />
        <Route path="/subjects/:id" element={<SubjectPage />} />
        <Route path="/revisions" element={<RevisionsPage />} />
        <Route path="/statistics" element={<StatisticsPage />} />
        <Route path="/objectives" element={<ObjectivesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/bulletin" element={<ReportPage />} />
        <Route path="/bac" element={<BacPage />} />
        <Route path="/planning" element={<PlanningPage />} />
        <Route path="/assistant" element={<AssistantPage />} />
        <Route path="/badges" element={<BadgesPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/mock-exam" element={<MockExamPage />} />
        <Route path="/cards" element={<CardsPage />} />
        <Route path="/mistakes" element={<MistakesPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
