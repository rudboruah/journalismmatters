import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { firstAllowedPath, type DeskPageKey } from '@/lib/api'
import { useDesk } from './desk-context'

/** Blocks a desk route when the signed-in role lacks that page. */
export default function RequirePage({
  page,
  children,
}: {
  page: DeskPageKey
  children: ReactNode
}) {
  const { permissions } = useDesk()
  if (!permissions.pages.includes(page)) {
    return <Navigate to={firstAllowedPath(permissions.pages)} replace />
  }
  return children
}
