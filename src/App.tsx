import { BrowserRouter } from 'react-router-dom'
import { AppDataProvider } from './app/providers/AppDataProvider'
import { AppRoutes } from './app/routes/AppRoutes'

export default function App() {
  return (
    <BrowserRouter>
      <AppDataProvider>
        <AppRoutes />
      </AppDataProvider>
    </BrowserRouter>
  )
}
