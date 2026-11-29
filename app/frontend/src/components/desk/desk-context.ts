import { createContext, useContext } from 'react'
import type { DeskStats, DeskUser, UserPermissions } from '@/lib/api'

export interface DeskContextValue {
  user: DeskUser
  permissions: UserPermissions
  stats: DeskStats | null
  statsLoading: boolean
  statsError: string | null
  refreshStats: () => void
  refreshUser: () => void | Promise<void>
  signOut: () => void
  canAccess: (page: UserPermissions['pages'][number]) => boolean
}

export const DeskContext = createContext<DeskContextValue | null>(null)

export function useDesk(): DeskContextValue {
  const ctx = useContext(DeskContext)
  if (!ctx) throw new Error('useDesk must be used within DeskLayout')
  return ctx
}
