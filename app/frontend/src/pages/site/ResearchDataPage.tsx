import Reveal, { PageIntro } from '@/components/site/Reveal'
import { Container, Eyebrow, Lede, OutlineButton, PageH1, PrimaryButton } from '@/components/site/ui'

/** All figures on this page are invented for design review. */
const THEME_TO_IMPACT = [
  { theme: 'Accountability', policy: 42, mobilisation: 18, enforcement: 28, debate: 12 },
  { theme: 'Environment', policy: 31, mobilisation: 22, enforcement: 27, debate: 20 },
  { theme: 'Defending democracy', policy: 14, mobilisation: 48, enforcement: 8, debate: 30 },
  { theme: 'Local democracy', policy: 36, mobilisation: 24, enforcement: 21, debate: 19 },
  { theme: 'Public health', policy: 29, mobilisation: 11, enforcement: 34, debate: 26 },
  { theme: 'Human rights', policy: 18, mobilisation: 16, enforcement: 12, debate: 54 },
  { theme: 'Corruption', policy: 33, mobilisation: 27, enforcement: 24, debate: 16 },
] as const

const IMPACT_KEYS = [
  { key: 'policy', label: 'Policy / legislative change', color: '#1A1A1A' },
  { key: 'mobilisation', label: 'Civic mobilisation', color: '#B23A1E' },
  { key: 'enforcement', label: 'Enforcement / remedy', color: '#6B6358' },
  { key: 'debate', label: 'Public debate / scrutiny', color: '#A89F90' },
] as const

const REGIONS = [
  { region: 'North America', cases: 38, share: 0.34 },
  { region: 'Europe', cases: 31, share: 0.28 },
  { region: 'Sub-Saharan Africa', cases: 14, share: 0.13 },
  { region: 'Latin America', cases: 11, share: 0.1 },
  { region: 'South Asia', cases: 8, share: 0.07 },
  { region: 'Middle East & North Africa', cases: 6, share: 0.05 },
  { region: 'East Asia & Pacific', cases: 3, share: 0.03 },
] as const

const REPORTS = [
  {
    period: 'Q4 2025',
    title: 'Which investigations move policy?',
    blurb:
      'A first cut of sealed impact cases by theme, showing where documentation most often precedes legislative or administrative change.',
  },
  {
    period: 'Q1 2026',
    title: 'Regions the record still misses',
    blurb:
      'Comparing story density against press-freedom indices to mark geographies where civic impact is least documented.',
  },
  {
    period: 'Q2 2026',
    title: 'From witness to remedy',
    blurb:
      'Median time from publication to verified outcome across case types, with a caution note on causality.',
  },
] as const

const AUDIENCES = [
  {
    title: 'Researchers',
    text: 'Download anonymised case tables and methodology notes for secondary analysis. Raw narrative fields stay behind editorial review.',
  },
  {
    title: 'Funders',
    text: 'See where impact documentation clusters, and where independent reporting still goes unrecorded after a measurable civic result.',
  },
  {
    title: 'Educators',
    text: 'Use periodic briefs and selected case packs in classrooms without treating correlation as proof of causation.',
  },
] as const

export default function ResearchDataPage() {
  return (
    <>
      <Container as="section" className="pb-14 pt-16 lg:pt-[88px]">
        <PageIntro>
          <p className="m-0 mb-4 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#B23A1E]">
            Mock preview
          </p>
          <Eyebrow>Research and data</Eyebrow>
          <PageH1>What the impact database can teach</PageH1>
          <Lede>
            Aggregated data from impact cases will be made available to researchers, funders, and educators. The Portal
            will publish periodic analytical reports drawing on its database — for example, examining which types of
            journalism produce which types of civic impact, or which regions are most underserved by impact
            documentation.
          </Lede>
          <p className="m-0 mt-5 max-w-[42rem] text-[15px] leading-[1.55] text-[#595959]">
            Figures below are invented for design review. They are not drawn from the live database.
          </p>
        </PageIntro>
      </Container>

      <section className="bg-[#1A1A1A] text-white">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-10 py-16">
          {[
            { figure: '112', label: 'Sealed impact cases in the mock corpus' },
            { figure: '27', label: 'Countries represented' },
            { figure: '4', label: 'Impact families tracked' },
            { figure: 'Q', label: 'Periodic reports for open reuse' },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col gap-3 border-t border-[#595959] pt-5">
              <span className="font-serif text-[48px] leading-none">{stat.figure}</span>
              <span className="text-[16px] leading-[1.5] text-[#D4D4D4]">{stat.label}</span>
            </div>
          ))}
        </Container>
      </section>

      <Reveal>
        <Container as="section" className="flex flex-col gap-8 pb-10 pt-[88px]">
          <div className="flex max-w-[760px] flex-col gap-3">
            <h2 className="m-0 font-serif text-[30px] font-semibold sm:text-[36px]">
              Journalism type → civic impact
            </h2>
            <p className="m-0 text-[17px] leading-[1.6] text-[#404040]">
              Share of sealed cases in each theme that ended in a given impact family. Built to show pattern, not to
              claim that one form of journalism causes one outcome.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2" aria-hidden>
            {IMPACT_KEYS.map((item) => (
              <span key={item.key} className="inline-flex items-center gap-2 text-[13px] text-[#404040]">
                <span className="size-2.5" style={{ backgroundColor: item.color }} />
                {item.label}
              </span>
            ))}
          </div>

          <div className="flex flex-col gap-5" role="list" aria-label="Mock theme to impact distribution">
            {THEME_TO_IMPACT.map((row) => (
              <div key={row.theme} className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[11rem_minmax(0,1fr)]" role="listitem">
                <p className="m-0 text-[14px] font-semibold leading-snug text-[#1A1A1A]">{row.theme}</p>
                <div className="flex h-8 w-full overflow-hidden bg-[#EFEDE8]" aria-hidden>
                  {IMPACT_KEYS.map((item) => {
                    const value = row[item.key]
                    return (
                      <span
                        key={item.key}
                        title={`${item.label}: ${value}%`}
                        style={{ width: `${value}%`, backgroundColor: item.color }}
                        className="h-full"
                      />
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </Container>
      </Reveal>

      <Reveal>
        <Container
          as="section"
          className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-14 border-t border-[#E5E5E5] pb-[72px] pt-14"
        >
          <div className="flex flex-col gap-5">
            <h2 className="m-0 font-serif text-[30px] font-semibold sm:text-[36px]">
              Where documentation is thin
            </h2>
            <p className="m-0 text-[17px] leading-[1.6] text-[#404040]">
              Mock distribution of sealed cases by region. The point of the chart is the gap: places where journalism
              has outcomes that the Portal still rarely records.
            </p>
            <div className="flex flex-col gap-4 pt-2">
              {REGIONS.map((item) => (
                <div key={item.region} className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-3">
                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3">
                      <span className="text-[14px] font-medium text-[#1A1A1A]">{item.region}</span>
                      <span className="text-[13px] text-[#595959]">{item.cases}</span>
                    </div>
                    <div className="h-2 bg-[#EFEDE8]">
                      <div className="h-full bg-[#B23A1E]" style={{ width: `${item.share * 100}%` }} />
                    </div>
                  </div>
                  <span className="text-right text-[13px] text-[#595959]">{Math.round(item.share * 100)}%</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <h2 className="m-0 font-serif text-[30px] font-semibold sm:text-[36px]">
                Periodic reports
              </h2>
              <p className="m-0 text-[17px] leading-[1.6] text-[#404040]">
                Short analytical briefs drawn from the sealed corpus, published on a fixed cadence and free to cite.
              </p>
            </div>
            <ol className="m-0 flex list-none flex-col gap-0 p-0">
              {REPORTS.map((report) => (
                <li key={report.title} className="border-t border-[#E5E5E5] py-5">
                  <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#B23A1E]">
                    {report.period}
                  </p>
                  <p className="m-0 mt-2 font-serif text-[22px] leading-snug">{report.title}</p>
                  <p className="m-0 mt-2 text-[15px] leading-[1.55] text-[#404040]">{report.blurb}</p>
                  <p className="m-0 mt-3 text-[14px] text-[#8C8C8C]">PDF · mock link</p>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </Reveal>

      <Reveal>
        <section className="bg-[#F5F4F1]">
          <Container className="flex flex-col gap-10 py-[72px]">
            <div className="flex max-w-[720px] flex-col gap-3">
              <h2 className="m-0 font-serif text-[30px] font-semibold sm:text-[36px]">Who this is for</h2>
              <p className="m-0 text-[17px] leading-[1.6] text-[#404040]">
                Access is framed for people who will treat the numbers carefully: secondary research, grant strategy, and
                teaching — not marketing claims about journalism’s power.
              </p>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-8">
              {AUDIENCES.map((item) => (
                <div key={item.title} className="flex flex-col gap-3 border-t-2 border-[#1A1A1A] pt-4">
                  <h3 className="m-0 font-serif text-[24px] font-semibold">{item.title}</h3>
                  <p className="m-0 text-[16px] leading-[1.6] text-[#404040]">{item.text}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <PrimaryButton to="/submit">Nominate a case</PrimaryButton>
              <OutlineButton to="/stories">Browse impact stories</OutlineButton>
            </div>
          </Container>
        </section>
      </Reveal>
    </>
  )
}
