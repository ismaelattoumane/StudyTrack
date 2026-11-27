import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { SubjectsPage } from './app/routes/SubjectsPage'
import { SubjectPage } from './app/routes/SubjectPage'
import { RevisionsPage } from './features/revisions/RevisionsPage'
import { StatisticsPage } from './app/routes/StatisticsPage'
import { ObjectivesPage } from './app/routes/ObjectivesPage'
import { SettingsPage } from './app/routes/SettingsPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/subjects" element={<SubjectsPage />} />
          <Route path="/subjects/:id" element={<SubjectPage />} />
          <Route path="/revisions" element={<RevisionsPage />} />
          <Route path="/statistics" element={<StatisticsPage />} />
          <Route path="/objectives" element={<ObjectivesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
