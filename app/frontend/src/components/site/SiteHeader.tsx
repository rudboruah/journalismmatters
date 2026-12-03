import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { ChevronDown, Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi } from '@/lib/api'
import { Container } from './ui'

const PRO_LINKS = [
  { label: 'Impact stories', to: '/stories' },
  { label: 'Map', to: '/map' },
  { label: 'Video', to: '/video' },
] as const

function ProMenu() {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1 rounded-[3px] bg-[#5C4033] px-3 py-1.5 text-[13px] font-semibold text-white"
      >
        Pro
        <ChevronDown className="size-3.5 opacity-80" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 top-[calc(100%+6px)] z-40 min-w-[11rem] border border-[#E5E5E5] bg-white py-2 shadow-sm"
        >
          {PRO_LINKS.map((item) => (
            <Link
              key={item.to}
              role="menuitem"
              to={item.to}
              onClick={() => setOpen(false)}
              className="block px-3 py-2 text-[14px] text-[#1A1A1A] no-underline hover:bg-[#FAFAF8]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export default function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const themes = useFetch((s) => publicApi.themes(s), [])
  const themeNames = (themes.data?.themes ?? []).map((theme) => theme.name)

  return (
    <header className="border-b border-[#E5E5E5]">
      <Container className="relative flex items-start justify-between gap-4 pb-5 pt-4 sm:pb-6 sm:pt-5">
        <Link
          to="/"
          className="font-serif text-[34px] font-semibold leading-none tracking-[-0.03em] no-underline sm:text-[44px] lg:text-[52px]"
        >
          Journalism Matters
        </Link>

        <div className="flex items-center gap-3 pt-1 sm:gap-4 sm:pt-2">
          <Link
            to="/research"
            className="hidden text-[13px] font-medium text-[#595959] no-underline hover:text-[#1A1A1A] hover:underline md:inline"
          >
            Research &amp; data
          </Link>
          <Button asChild variant="accent" size="sm" className="hidden rounded-[3px] px-4 sm:inline-flex">
            <Link to="/submit">Submit a story</Link>
          </Button>
          <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="rounded-[3px] border-[#8C8C8C] lg:hidden"
                aria-label="Open menu"
              >
                <Menu />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-sm rounded-[4px] p-6">
              <DialogHeader>
                <DialogTitle className="font-serif text-xl">Menu</DialogTitle>
                <DialogDescription className="sr-only">Site navigation</DialogDescription>
              </DialogHeader>
              <nav className="flex flex-col gap-4 py-2">
                {PRO_LINKS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="text-[15px] font-medium no-underline"
                  >
                    {item.label}
                  </Link>
                ))}
                <Link to="/manifesto" onClick={() => setMobileOpen(false)} className="text-[15px] font-medium no-underline">
                  Manifesto
                </Link>
                <Link to="/research" onClick={() => setMobileOpen(false)} className="text-[15px] font-medium no-underline">
                  Research &amp; data
                </Link>
                {themeNames.map((theme) => (
                  <Link
                    key={theme}
                    to={`/stories?theme=${encodeURIComponent(theme)}`}
                    onClick={() => setMobileOpen(false)}
                    className="text-[15px] font-medium no-underline"
                  >
                    {theme}
                  </Link>
                ))}
              </nav>
              <Button asChild variant="accent" className="mt-2 w-full rounded-[3px]">
                <Link to="/submit" onClick={() => setMobileOpen(false)}>
                  Submit a story
                </Link>
              </Button>
            </DialogContent>
          </Dialog>
        </div>
      </Container>

      <div className="border-t border-[#E5E5E5]">
        <Container className="hidden items-center justify-between gap-6 py-2.5 lg:flex">
          <div className="flex items-center gap-4">
            <ProMenu />
            <NavLink
              to="/manifesto"
              className={({ isActive }) =>
                `text-[14px] font-medium no-underline underline-offset-[5px] ${
                  isActive ? 'underline decoration-[#B23A1E] decoration-2' : 'hover:underline'
                }`
              }
            >
              Manifesto
            </NavLink>
          </div>
          <nav aria-label="Themes" className="flex flex-wrap items-center justify-end">
            {themeNames.map((theme, index) => (
              <span key={theme} className="inline-flex items-center">
                {index > 0 && (
                  <span aria-hidden className="mx-2.5 text-[12px] text-[#BDBDBD]">
                    /
                  </span>
                )}
                <Link
                  to={`/stories?theme=${encodeURIComponent(theme)}`}
                  className="text-[14px] font-medium text-[#1A1A1A] no-underline hover:underline"
                >
                  {theme}
                </Link>
              </span>
            ))}
          </nav>
        </Container>
      </div>
    </header>
  )
}
