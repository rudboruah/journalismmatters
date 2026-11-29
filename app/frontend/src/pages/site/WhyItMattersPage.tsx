import { Link } from 'react-router-dom'
import Reveal, { PageIntro } from '@/components/site/Reveal'
import { Container, ErrorLine, Eyebrow, Lede, OutlineButton, PageH1, PrimaryButton } from '@/components/site/ui'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi, type CrisisStat } from '@/lib/api'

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

const statHeading = 'm-0 mt-2 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#D4D4D4]'

export default function WhyItMattersPage() {
  const { data, error } = useFetch((s) => publicApi.whyItMatters(s), [])

  return (
    <>
      <Container as="section" className="pb-16 pt-16 lg:pt-[88px]">
        <PageIntro>
          <Eyebrow>Why it matters</Eyebrow>
          <PageH1>What democracies stand to lose if independent journalism disappears</PageH1>
          <Lede>
            Original, independent public interest journalism bears witness, holds power to account and gives citizens
            the facts they need to govern themselves. The business models that paid for it are failing. Journalism
            Matters exists to show what is at stake.
          </Lede>
        </PageIntro>
      </Container>

      <section className="bg-[#1A1A1A] text-white">
        <Container className="flex flex-col gap-10 py-20">
          <div className="flex max-w-[820px] flex-col gap-4">
            <h2 className="m-0 font-serif text-[34px] font-normal leading-[1.1] sm:text-[40px]">
              A business model under great strain
            </h2>
            <p className="m-0 text-[18px] leading-[1.6] text-[#D4D4D4]">
              Newspapers are closing and newsrooms shrinking on both sides of the Atlantic. The figures below come from
              the most authoritative studies available; most measure change since 2005 or 2008, when the decline began in
              earnest.
            </p>
          </div>
          {error && <ErrorLine message={error} />}
          <h3 className={statHeading}>United States</h3>
          <StatGrid stats={data?.usStats ?? []} />
          <h3 className={statHeading}>Europe</h3>
          <StatGrid stats={data?.euStats ?? []} />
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
          <h2 className="m-0 mb-3 font-serif text-[30px] font-semibold sm:text-[36px]">What public interest journalism does</h2>
          <p className="m-0 mb-9 max-w-[720px] text-[18px] leading-[1.6] text-[#404040]">
            It is easy to take for granted until it is gone. The impact stories on this site show it at work in four
            ways.
          </p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-8">
            {(data?.roles ?? []).map((r) => (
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
          className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-12 pb-[88px] pt-12"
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
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-end gap-12 pb-[88px] pt-[72px]">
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
            <OutlineButton to="/sustaining">Sustaining journalism</OutlineButton>
          </div>
        </Container>
      </section>
    </>
  )
}
