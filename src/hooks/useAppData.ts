import { useContext } from 'react'
import { AppDataContext, type AppDataContextValue } from '../app/providers/appDataContext'

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext)
  if (!ctx) throw new Error('useAppData doit être utilisé dans <AppDataProvider>')
  return ctx
}
