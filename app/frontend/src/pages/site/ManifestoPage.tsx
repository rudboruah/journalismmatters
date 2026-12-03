import { Link } from 'react-router-dom'
import Reveal, { PageIntro } from '@/components/site/Reveal'
import MockImage from '@/components/site/MockImage'
import PlayButton from '@/components/site/PlayButton'
import {
  Container,
  ErrorLine,
  Eyebrow,
  Lede,
  OutlineButton,
  PageH1,
  PrimaryButton,
  SectionTitle,
  TextLink,
} from '@/components/site/ui'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi, type CrisisStat, type FundingCategory } from '@/lib/api'
import { cn } from '@/lib/utils'

function StatGrid({ stats }: { stats: CrisisStat[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-8">
      {stats.map((s) => (
        <div key={s.id} className="flex flex-col gap-[10px] border-t border-[#595959] pt-5">
          <span className="font-serif text-[44px] leading-none">{s.figure}</span>
          <span className="text-[17px] leading-[1.55] text-[#D4D4D4]">{s.text}</span>
          <a href={s.url} target="_blank" rel="noreferrer" className="text-[13px] text-[#BDBDBD] underline">
            {s.source}
          </a>
        </div>
      ))}
    </div>
  )
}

const FUNDING_SECTIONS: { key: FundingCategory; title: string; text: string }[] = [
  {
    key: 'public',
    title: 'Public funding and policy',
    text: 'Governments supporting news while protecting its independence, through arm’s-length subsidies and dedicated public bodies.',
  },
  {
    key: 'platform',
    title: 'Payments from technology platforms',
    text: 'Laws requiring the largest digital platforms to compensate the news organisations whose journalism they benefit from.',
  },
  {
    key: 'philanthropy',
    title: 'Philanthropy and pooled funds',
    text: 'Foundations and governments pooling resources to fund independent journalism, often at local level or in difficult environments.',
  },
  {
    key: 'reader',
    title: 'Reader revenue and membership',
    text: 'Newsrooms funded directly by the people who read them, through donations, memberships and cooperatives.',
  },
  {
    key: 'invest',
    title: 'Investment and business support',
    text: 'Loans, equity and practical help that build independent media into sustainable businesses, often where press freedom is under pressure.',
  },
  {
    key: 'ownership',
    title: 'Trust and nonprofit ownership',
    text: 'Ownership structures designed to protect a news organisation’s independence for the long term.',
  },
]

const statHeading = 'm-0 mt-2 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#D4D4D4]'
const aboutH2 = 'm-0 font-serif text-[26px] font-semibold sm:text-[30px]'
const aboutP = 'm-0 text-[17px] leading-[1.65] text-[#404040]'

export default function ManifestoPage() {
  const why = useFetch((s) => publicApi.whyItMatters(s), [])
  const funding = useFetch((s) => publicApi.fundingModels(s), [])
  const about = useFetch((s) => publicApi.about(s), [])

  return (
    <>
      <Container as="section" className="pb-12 pt-16 lg:pt-[72px]">
        <PageIntro>
          <Eyebrow>Manifesto</Eyebrow>
          <PageH1>Why Journalism Matters exists</PageH1>
          <Lede>
            We document the civic impact of independent journalism, show what fails when that journalism disappears, and
            help build the case for sustaining it.
          </Lede>
        </PageIntro>
      </Container>

      <section id="why-it-matters" className="scroll-mt-6 bg-[#1A1A1A] text-white">
        <Container className="flex flex-col gap-10 py-20">
          <div className="flex max-w-[820px] flex-col gap-4">
            <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#D4D4D4]">Why it matters</p>
            <h2 className="m-0 font-serif text-[34px] font-normal leading-[1.1] sm:text-[40px]">
              A business model under great strain
            </h2>
            <p className="m-0 text-[18px] leading-[1.6] text-[#D4D4D4]">
              Newspapers are closing and newsrooms shrinking on both sides of the Atlantic. The figures below come from
              the most authoritative studies available; most measure change since 2005 or 2008, when the decline began in
              earnest.
            </p>
          </div>
          {why.error && <ErrorLine message={why.error} />}
          <h3 className={statHeading}>United States</h3>
          <StatGrid stats={why.data?.usStats ?? []} />
          <h3 className={statHeading}>Europe</h3>
          <StatGrid stats={why.data?.euStats ?? []} />
          <p className="m-0 max-w-[820px] text-[15px] leading-[1.6] text-[#BDBDBD]">
            Europe has no single count of closures: the first EU-wide study of news deserts, by the European University
            Institute in 2024, found a considerable lack of data on local media across member states. Building that
            evidence is part of what Journalism Matters sets out to do.
          </p>
          <p className="m-0 max-w-[760px] text-[18px] leading-[1.65] text-[#D4D4D4]">
            Advertising that once funded newsrooms has moved to the large digital platforms, and many readers now expect
            news to be free. Local and regional outlets, closest to the communities they serve, are closing fastest,
            leaving whole areas without a dedicated source of local reporting.
          </p>
        </Container>
      </section>

      <Reveal>
        <Container as="section" className="pb-10 pt-[88px]">
          <h2 className="m-0 mb-3 font-serif text-[30px] font-semibold sm:text-[36px]">
            What public interest journalism does
          </h2>
          <p className="m-0 mb-9 max-w-[720px] text-[18px] leading-[1.6] text-[#404040]">
            It is easy to take for granted until it is gone. The impact stories on this site show it at work in four
            ways.
          </p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-8">
            {(why.data?.roles ?? []).map((r) => (
              <div key={r.id} className="flex flex-col gap-3 border-t-2 border-[#1A1A1A] pt-4">
                <h3 className="m-0 font-serif text-[24px] font-semibold">{r.title}</h3>
                <p className="m-0 text-[16px] leading-[1.6] text-[#404040]">{r.text}</p>
              </div>
            ))}
          </div>
        </Container>
      </Reveal>

      <Reveal>
        <Container
          as="section"
          className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-12 pb-[72px] pt-12"
        >
          <div className="flex flex-col gap-5">
            <h2 className="m-0 font-serif text-[30px] font-semibold sm:text-[36px]">What we lose when it goes</h2>
            <p className="m-0 text-[18px] leading-[1.65] text-[#404040]">
              When journalism disappears, wrongdoing goes unseen, public money goes unscrutinised and communities lose a
              shared account of what is happening around them. That leaves more room for rumour and disinformation, and
              weakens the trust that democracies depend on.
            </p>
            <p className="m-0 text-[18px] leading-[1.65] text-[#404040]">
              [Evidence paragraph: research on the civic effects of news closures, e.g. on scrutiny of public spending,
              election participation and polarisation. Sources to be confirmed.]
            </p>
          </div>
          <Link
            to="/stories/potsdam-secret-meeting"
            className="flex flex-col gap-[14px] bg-[#F5F4F1] p-6 no-underline sm:p-8"
          >
            <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.08em] text-[#B23A1E]">
              See it in action · Germany
            </p>
            <h3 className="m-0 font-serif text-[28px] font-semibold leading-[1.2]">
              A secret meeting near Potsdam, and the millions who took to the streets
            </h3>
            <p className="m-0 text-[16px] leading-[1.6] text-[#404040]">
              How a small, donation-funded newsroom put a hidden plan on the record and prompted some of Germany’s
              largest pro-democracy protests in recent history.
            </p>
            <span className="font-medium">Read the impact story →</span>
          </Link>
        </Container>
      </Reveal>

      <section className="border-t border-[#E5E5E5]">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-end gap-12 pb-[72px] pt-[64px]">
          <div className="flex flex-col gap-4">
            <h2 className="m-0 font-serif text-[30px] font-semibold sm:text-[36px]">What Journalism Matters does</h2>
            <p className="m-0 text-[18px] leading-[1.65] text-[#404040]">
              We document the civic impact of independent journalism around the world, make that evidence available to
              everyone, and bring together publishers, funders and policymakers to share new, sustainable ways of paying
              for it, especially at local and regional level.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <PrimaryButton to="/stories">Explore the stories</PrimaryButton>
            <OutlineButton to="/research">Research &amp; data</OutlineButton>
          </div>
        </Container>
      </section>

      <section id="sustaining" className="scroll-mt-6 border-t border-[#E5E5E5]">
        <Container className="pb-6 pt-16">
          <PageIntro>
            <Eyebrow>Sustaining journalism</Eyebrow>
            <h2 className="m-0 max-w-[960px] font-serif text-[34px] font-normal leading-[1.08] tracking-[-0.02em] sm:text-[44px]">
              How independent journalism is being funded around the world
            </h2>
            <Lede>
              There is no single answer to the crisis in journalism’s business model. Governments, philanthropists,
              technology platforms, readers and owners are all trying new approaches. Here are some of the most
              significant, with links to learn more.
            </Lede>
            <p className="m-0 max-w-[760px] text-[15px] leading-[1.55] text-[#595959]">
              Journalism Matters shares these examples for information and to encourage debate. Inclusion does not imply
              endorsement or partnership, and we do not design, operate or broker funding schemes. Details as of November
              2026.
            </p>
          </PageIntro>
        </Container>
      </section>

      {funding.error && (
        <Container>
          <ErrorLine message={funding.error} />
        </Container>
      )}

      {FUNDING_SECTIONS.map((section, i) => {
        const models = funding.data?.grouped[section.key] ?? []
        return (
          <section key={section.key} className={cn(i % 2 === 1 && 'bg-[#F5F4F1]')}>
            <Reveal>
              <Container className="py-[64px]">
                <h3 className="m-0 mb-[10px] font-serif text-[28px] font-semibold sm:text-[32px]">{section.title}</h3>
                <p className="m-0 mb-8 max-w-[720px] text-[18px] leading-[1.6] text-[#404040]">{section.text}</p>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-8">
                  {models.map((m) => (
                    <div key={m.id} className="flex flex-col gap-[10px] border-t-2 border-[#1A1A1A] pt-4">
                      <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#B23A1E]">
                        {m.where_label}
                      </span>
                      <h4 className="m-0 font-serif text-[22px] font-semibold leading-[1.25]">{m.name}</h4>
                      <p className="m-0 text-[16px] leading-[1.6] text-[#404040]">{m.text}</p>
                      <a
                        href={m.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[15px] font-medium underline underline-offset-2"
                      >
                        {m.link_text} →
                      </a>
                    </div>
                  ))}
                </div>
              </Container>
            </Reveal>
          </section>
        )
      })}

      <section className="border-t border-[#E5E5E5]">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-end gap-10 pb-[72px] pt-[64px]">
          <div className="flex flex-col gap-3">
            <h2 className="m-0 font-serif text-[30px] font-semibold sm:text-[34px]">Know a model that works?</h2>
            <p className="m-0 text-[18px] leading-[1.6] text-[#404040]">
              We are building this guide with publishers, funders and policymakers, with a particular focus on local and
              regional journalism. Tell us about an approach we should include.
            </p>
          </div>
          <div>
            <PrimaryButton to="/submit" accent>
              Suggest a funding model
            </PrimaryButton>
          </div>
        </Container>
      </section>

      <section id="about" className="scroll-mt-6 border-t border-[#E5E5E5] bg-[#F5F4F1]">
        <Container className="py-16">
          <PageIntro>
            <Eyebrow>About us</Eyebrow>
            <h2 className="m-0 max-w-[960px] font-serif text-[34px] font-normal leading-[1.08] tracking-[-0.02em] sm:text-[44px]">
              Documenting what independent journalism does for democracy
            </h2>
            <Lede>
              Journalism Matters is an independent, nonprofit initiative. We record the civic impact of original,
              independent public interest journalism around the world, show what we risk losing as its business models
              fail, and help make the case for new ways to sustain it.
            </Lede>
          </PageIntro>
        </Container>
      </section>

      <section className="bg-[#F5F4F1]">
        <Container className="pb-16">
          <h2 className="m-0 mb-9 font-serif text-[30px] font-semibold sm:text-[36px]">Our objects</h2>
          {about.error && <ErrorLine message={about.error} />}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-8">
            {(about.data?.objects ?? []).map((o) => (
              <div key={o.id} className="flex flex-col gap-3 border-t-2 border-[#1A1A1A] pt-4">
                <span className="font-serif text-[32px] text-[#B23A1E]">{o.n}</span>
                <h3 className="m-0 font-serif text-[22px] font-semibold leading-[1.25]">{o.title}</h3>
                <p className="m-0 text-[16px] leading-[1.6] text-[#404040]">{o.text}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <Reveal>
        <Container as="section" className="pb-10 pt-[72px]">
          <div id="board" className="scroll-mt-6" />
          <h2 className="m-0 mb-3 font-serif text-[30px] font-semibold sm:text-[36px]">Board of Directors</h2>
          <p className="m-0 mb-9 max-w-[720px] text-[18px] leading-[1.6] text-[#404040]">
            Our founding board brings together decades of experience leading news organisations in Europe and the United
            States.
          </p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-10">
            {(about.data?.board ?? []).map((b) => (
              <div key={b.id} className="flex flex-col gap-[14px]">
                <MockImage label="[Portrait]" aspect="aspect-[4/5]" />
                <h3 className="m-0 font-serif text-[24px] font-semibold">{b.name}</h3>
                <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.08em] text-[#B23A1E]">{b.role}</p>
                <p className="m-0 text-[16px] leading-[1.6] text-[#404040]">{b.bio}</p>
              </div>
            ))}
          </div>
        </Container>
      </Reveal>

      <Container
        as="section"
        className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-12 pb-12 pt-12"
      >
        <div className="flex flex-col gap-4">
          <h2 className={aboutH2}>Advisory Board</h2>
          <p className={aboutP}>
            An Advisory Board of journalists, publishers and experts from around the world will provide informal
            strategic guidance. Members will be announced in [month year].
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <h2 className={aboutH2}>Independence and funding</h2>
          <p className={aboutP}>
            Journalism Matters is editorially independent. Funders have no say in which stories we feature, and we will
            publish a list of our funders and the support they provide. [Funding policy to be confirmed by the Board.]
          </p>
        </div>
      </Container>

      <section className="border-t border-[#E5E5E5]">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-12 pb-[72px] pt-16">
          <div className="flex flex-col gap-4">
            <h2 className={aboutH2}>Governance</h2>
            <p className={aboutP}>
              Journalism Matters is the public name of Journalism Matters Limited, a company limited by guarantee
              registered in England and Wales (company number [NUMBER]). It is governed by its Board of Directors, which
              oversees strategy, governance and remuneration.
            </p>
            <p className={aboutP}>Registered office: 17 Barnsbury Street, London N1 1PW.</p>
          </div>
          <div id="contact" className="flex scroll-mt-6 flex-col gap-4">
            <h2 className={aboutH2}>Get in touch</h2>
            <p className={aboutP}>Newsrooms, funders and partners are welcome to contact us.</p>
            <p className="m-0 text-[17px]">
              <a href="mailto:contact@journalismmatters.world" className="underline">
                [contact@journalismmatters.world]
              </a>
            </p>
          </div>
        </Container>
      </section>

      <Reveal>
        <Container
          as="section"
          className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-center gap-12 border-t border-[#E5E5E5] py-16"
        >
          <MockImage label="[Interactive world map of stories]" aspect="aspect-[16/10]" />
          <div className="flex flex-col gap-5">
            <SectionTitle>Journalism that mattered, everywhere</SectionTitle>
            <p className="m-0 text-[18px] leading-[1.6] text-[#404040]">
              From national investigations to the local paper covering the council meeting, browse impact stories by
              country and region.
            </p>
            <TextLink to="/map">Open the map →</TextLink>
          </div>
        </Container>
      </Reveal>

      <Reveal>
        <Container as="section" className="pb-16 pt-6">
          <div className="mb-7 flex flex-wrap items-baseline justify-between gap-4">
            <SectionTitle>Watch: journalism that made a difference</SectionTitle>
            <TextLink to="/video">All videos →</TextLink>
          </div>
          <div className="flex flex-wrap items-center gap-10">
            <Link
              to="/video"
              aria-label="Play: Why journalism matters"
              className="relative flex aspect-[16/9] min-w-0 flex-[2_1_560px] items-center justify-center bg-[#1A1A1A] no-underline"
            >
              <PlayButton />
              <span className="absolute bottom-4 left-5 text-[14px] text-[#D4D4D4]">[Introductory film · 2–3 min]</span>
            </Link>
            <div className="flex flex-[1_1_300px] flex-col gap-4">
              <Eyebrow>Featured film</Eyebrow>
              <h3 className="m-0 font-serif text-[28px] font-semibold leading-[1.2]">
                [Why original, independent journalism matters]
              </h3>
              <p className="m-0 text-[17px] leading-[1.6] text-[#404040]">
                [A short introduction to Journalism Matters: journalists, newsrooms and the people their reporting
                helped, in their own words.]
              </p>
            </div>
          </div>
        </Container>
      </Reveal>

      <section className="border-t border-[#E5E5E5]">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-end gap-12 py-16">
          <div className="flex flex-col gap-3">
            <SectionTitle>Know a story that made a difference?</SectionTitle>
            <p className="m-0 text-[18px] leading-[1.6] text-[#404040]">
              Newsrooms, journalists and readers can nominate reporting that led to real change.
            </p>
            <div>
              <PrimaryButton to="/submit" accent className="mt-3">
                Submit a story
              </PrimaryButton>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <SectionTitle as="h3">Research and data</SectionTitle>
            <p className="m-0 text-[18px] leading-[1.6] text-[#404040]">
              Aggregated impact cases for researchers, funders and educators, with periodic analytical reports.
            </p>
            <TextLink to="/research">Open research &amp; data →</TextLink>
          </div>
        </Container>
      </section>

      <section className="border-t border-[#E5E5E5]">
        <Container className="flex flex-col gap-6 py-12">
          <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#595959]">Supported by</p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(160px,100%),1fr))] gap-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <MockImage key={i} label="[Funder logo]" aspect="h-16" tone="bg-[#F5F4F1] text-[#595959]" size="text-[13px]" />
            ))}
          </div>
        </Container>
      </section>
    </>
  )
}
