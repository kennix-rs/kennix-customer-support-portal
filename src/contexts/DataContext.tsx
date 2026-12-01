import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { SupportError, supportService } from '../services/supportService'
import type { SupportState, User } from '../types'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

interface DataValue {
  state: SupportState | null
  users: User[]
  refresh: () => Promise<void>
  /** Runs one action, shows its success message or the reason it was refused, then reloads. */
  run: (action: () => Promise<unknown>, success: string) => Promise<boolean>
}
const DataContext = createContext<DataValue | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [state, setState] = useState<SupportState | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const refresh = useCallback(async () => {
    const [snapshot, accounts] = await Promise.all([supportService.getState(), supportService.listUsers()])
    setState(snapshot)
    setUsers(accounts)
  }, [])
  useEffect(() => { if (user) void refresh() }, [user, refresh])
  const run = useCallback(async (action: () => Promise<unknown>, success: string) => {
    try {
      await action()
      toast(success)
      return true
    } catch (error) {
      const missing = error instanceof SupportError ? error.missing : undefined
      toast(error instanceof Error ? error.message : 'Something went wrong', missing?.join(' · '), 'error')
      return false
    } finally {
      await refresh()
    }
  }, [refresh, toast])
  const value = useMemo(() => ({ state, users, refresh, run }), [state, users, refresh, run])
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const value = useContext(DataContext)
  if (!value) throw new Error('useData must be used within DataProvider')
  return value
}
