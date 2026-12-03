import { Link } from 'react-router-dom'
import { Container } from './ui'

const linkCls = 'text-white no-underline hover:underline'

export default function SiteFooter() {
  return (
    <footer className="bg-[#1A1A1A] text-[#D4D4D4]">
      <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-10 py-14 text-[15px] leading-[1.7]">
        <div className="flex flex-col gap-3">
          <p className="m-0 font-serif text-[22px] font-semibold text-white">Journalism Matters</p>
          <p className="m-0">
            Journalism Matters Limited, a company limited by guarantee registered in England and Wales, no. [COMPANY
            NUMBER]. 17 Barnsbury Street, London N1 1PW.
          </p>
        </div>
        <nav aria-label="Explore" className="flex flex-col gap-1">
          <Link to="/stories" className={linkCls}>Impact Stories</Link>
          <Link to="/map" className={linkCls}>Map</Link>
          <Link to="/manifesto" className={linkCls}>Manifesto</Link>
          <Link to="/research" className={linkCls}>Research &amp; Data</Link>
          <Link to="/sustaining" className={linkCls}>Sustaining Journalism</Link>
        </nav>
        <nav aria-label="Organisation" className="flex flex-col gap-1">
          <Link to="/manifesto#about" className={linkCls}>About &amp; governance</Link>
          <Link to="/manifesto#board" className={linkCls}>Board</Link>
          <Link to="/manifesto#sustaining" className={linkCls}>Support us</Link>
          <Link to="/manifesto#contact" className={linkCls}>Contact</Link>
        </nav>
        <nav aria-label="Legal" className="flex flex-col gap-1">
          <a href="#" className={linkCls}>Privacy</a>
          <a href="#" className={linkCls}>Terms</a>
          <a href="#" className={linkCls}>Accessibility</a>
        </nav>
      </Container>
    </footer>
  )
}
