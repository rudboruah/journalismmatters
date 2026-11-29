import { Link, NavLink } from 'react-router-dom'
import Logo from '@/components/Logo'
import { Container } from './ui'

const NAV: { label: string; to: string }[] = [
  { label: 'Impact Stories', to: '/stories' },
  { label: 'Themes', to: '/stories' },
  { label: 'Map', to: '/map' },
  { label: 'Video', to: '/video' },
  { label: 'Why It Matters', to: '/why-it-matters' },
  { label: 'Sustaining Journalism', to: '/sustaining' },
  { label: 'About', to: '/about' },
]

export default function SiteHeader() {
  return (
    <header className="border-b border-[#E5E5E5]">
      <Container className="flex flex-wrap items-center justify-between gap-4 py-5">
        <Link
          to="/"
          className="flex items-center gap-3 font-serif text-[26px] font-semibold tracking-[-0.01em] no-underline"
        >
          <Logo variant="colour" decorative className="size-10" />
          <span>Journalism Matters</span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-7 gap-y-3 text-[15px] font-medium">
          {NAV.map((item) =>
            item.to.includes('#') ? (
              <Link key={item.label} to={item.to} className="no-underline underline-offset-[6px] hover:underline">
                {item.label}
              </Link>
            ) : (
              <NavLink
                key={item.label}
                to={item.to}
                className={({ isActive }) =>
                  `no-underline underline-offset-[6px] ${isActive ? 'underline decoration-[#B23A1E] decoration-2' : 'hover:underline'}`
                }
              >
                {item.label}
              </NavLink>
            ),
          )}
          <Link to="/submit" className="rounded-[4px] bg-[#B23A1E] px-[18px] py-3 text-white no-underline">
            Submit a story
          </Link>
        </nav>
      </Container>
    </header>
  )
}
