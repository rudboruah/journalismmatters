import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Menu } from 'lucide-react'
import Logo from '@/components/Logo'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Container } from './ui'

const NAV: { label: string; to: string }[] = [
  { label: 'Impact Stories', to: '/stories' },
  { label: 'Map', to: '/map' },
  { label: 'Video', to: '/video' },
  { label: 'Why It Matters', to: '/why-it-matters' },
  { label: 'Research & Data', to: '/research' },
  { label: 'Sustaining Journalism', to: '/sustaining' },
  { label: 'About', to: '/about' },
]

function NavItems({
  onNavigate,
  className,
}: {
  onNavigate?: () => void
  className?: string
}) {
  return (
    <nav aria-label="Main" className={className}>
      {NAV.map((item) => (
        <NavLink
          key={item.label}
          to={item.to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `text-[15px] font-medium no-underline underline-offset-[6px] ${
              isActive ? 'underline decoration-[#B23A1E] decoration-2' : 'hover:underline'
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

export default function SiteHeader() {
  const [open, setOpen] = useState(false)

  return (
    <header className="border-b border-[#E5E5E5]">
      <Container className="flex items-center justify-between gap-4 py-4 sm:py-5">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2.5 font-serif text-[22px] font-semibold tracking-[-0.01em] no-underline sm:gap-3 sm:text-[26px]"
        >
          <Logo variant="colour" decorative className="size-8 shrink-0 sm:size-10" />
          <span className="truncate">Journalism Matters</span>
        </Link>

        <div className="hidden items-center gap-x-7 lg:flex">
          <NavItems className="flex flex-wrap items-center gap-x-7 gap-y-3" />
          <Button asChild variant="accent" className="rounded-[4px] px-[18px]">
            <Link to="/submit">Submit a story</Link>
          </Button>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="rounded-[4px] border-[#8C8C8C] lg:hidden"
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
            <NavItems
              onNavigate={() => setOpen(false)}
              className="flex flex-col gap-4 py-2"
            />
            <Button asChild variant="accent" className="mt-2 w-full rounded-[4px]">
              <Link to="/submit" onClick={() => setOpen(false)}>
                Submit a story
              </Link>
            </Button>
          </DialogContent>
        </Dialog>
      </Container>
    </header>
  )
}
