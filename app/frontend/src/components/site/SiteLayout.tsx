import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import SiteFooter from './SiteFooter'
import SiteHeader from './SiteHeader'

function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])
  useEffect(() => {
    if (!hash) return
    // Wait a tick so data-driven sections exist.
    const t = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 80)
    return () => window.clearTimeout(t)
  }, [pathname, hash])
  return null
}

/** White editorial shell for the public site. Desk routes never render inside this. */
export default function SiteLayout() {
  return (
    <div className="site flex flex-col bg-white font-sans text-[#1A1A1A]">
      <ScrollManager />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1 bg-white">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}
