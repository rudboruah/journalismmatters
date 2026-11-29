import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useFetch } from '@/hooks/use-fetch'
import { api, firstAllowedPath, pathAllowed, type DeskPageKey } from '@/lib/api'
import { clearToken, getToken, UNAUTHORIZED_EVENT } from '@/lib/auth'
import { Brand } from './Brand'
import { DeskContext, type DeskContextValue } from './desk-context'
import { SidebarContent } from './Sidebar'

/** Guards every /desk route: no token means straight to the login page. */
export default function DeskLayout() {
  const location = useLocation()
  if (!getToken()) {
    return <Navigate to="/desk/login" replace state={{ from: `${location.pathname}${location.search}` }} />
  }
  return <AuthedShell />
}

function AuthedShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const me = useFetch((signal) => api.me(signal), [])
  const stats = useFetch((signal) => api.stats(signal), [])

  const goToLogin = useCallback(() => {
    navigate('/desk/login', { replace: true, state: { from: `${location.pathname}${location.search}` } })
  }, [navigate, location.pathname, location.search])

  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, goToLogin)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, goToLogin)
  }, [goToLogin])

  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  const signOut = useCallback(() => {
    clearToken()
    navigate('/desk/login', { replace: true })
  }, [navigate])

  const user = me.data?.user
  const permissions = me.data?.permissions
  const value = useMemo<DeskContextValue | null>(
    () =>
      user && permissions
        ? {
            user,
            permissions,
            stats: stats.data,
            statsLoading: stats.loading && !stats.data,
            statsError: stats.error,
            refreshStats: stats.reload,
            refreshUser: me.reload,
            signOut,
            canAccess: (page: DeskPageKey) => permissions.pages.includes(page),
          }
        : null,
    [user, permissions, stats.data, stats.loading, stats.error, stats.reload, me.reload, signOut],
  )

  if (me.error && me.errorStatus !== 401) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-ink-900 px-6 text-center">
        <Brand />
        <p className="max-w-sm text-sm text-ink-300">{me.error}</p>
        <Button variant="outline" size="sm" onClick={me.reload}>
          Try again
        </Button>
      </div>
    )
  }

  if (!value) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-ink-900">
        <div className="animate-pulse-soft">
          <Brand />
        </div>
      </div>
    )
  }

  if (!pathAllowed(location.pathname, value.permissions.pages)) {
    return <Navigate to={firstAllowedPath(value.permissions.pages)} replace />
  }

  if (value.permissions.pages.length === 0) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-ink-900 px-6 text-center">
        <Brand />
        <p className="max-w-sm text-sm text-ink-300">
          Your account has no desk pages assigned. Ask an administrator to grant access.
        </p>
        <Button variant="outline" size="sm" onClick={signOut}>
          Sign out
        </Button>
      </div>
    )
  }

  return (
    <DeskContext.Provider value={value}>
      <div className="min-h-svh bg-background">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-ink-800 bg-ink-900 lg:block">
          <SidebarContent />
        </aside>

        {/* Mobile top bar */}
        <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-ink-800 bg-ink-900 px-4 lg:hidden">
          <Brand />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open menu"
            className="text-ink-100 hover:bg-ink-800"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu />
          </Button>
        </div>

        <AnimatePresence>
          {drawerOpen && (
            <>
              <motion.div
                key="scrim"
                className="fixed inset-0 z-40 bg-ink-950/60 lg:hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setDrawerOpen(false)}
              />
              <motion.aside
                key="drawer"
                className="fixed inset-y-0 left-0 z-50 w-72 border-r border-ink-800 bg-ink-900 lg:hidden"
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 38 }}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Close menu"
                  className="absolute right-3 top-4 text-ink-300 hover:bg-ink-800"
                  onClick={() => setDrawerOpen(false)}
                >
                  <X />
                </Button>
                <SidebarContent onNavigate={() => setDrawerOpen(false)} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <main className="flex min-h-svh flex-col lg:pl-64">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto w-full max-w-[1180px] flex-1 px-5 pb-10 pt-10 sm:px-8 lg:px-12 lg:pt-14"
          >
            <Outlet />
          </motion.div>
          <footer className="border-t border-border bg-card/40 px-5 py-5 sm:px-8 lg:px-12">
            <p className="mx-auto max-w-[1180px] text-[12px] text-muted-foreground">
              © {new Date().getFullYear()} Journalism Matters. All rights reserved.
            </p>
          </footer>
        </main>
      </div>
    </DeskContext.Provider>
  )
}
