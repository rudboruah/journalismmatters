import Reveal, { PageIntro } from '@/components/site/Reveal'
import { Container, ErrorLine, Eyebrow, Lede, PageH1, PrimaryButton } from '@/components/site/ui'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi, type FundingCategory } from '@/lib/api'
import { cn } from '@/lib/utils'

const SECTIONS: { key: FundingCategory; title: string; text: string }[] = [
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

export default function SustainingPage() {
  const { data, error } = useFetch((s) => publicApi.fundingModels(s), [])

  return (
    <>
      <Container as="section" className="pb-10 pt-16 lg:pt-[88px]">
        <PageIntro>
          <Eyebrow>Sustaining journalism</Eyebrow>
          <PageH1>How independent journalism is being funded around the world</PageH1>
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

      {error && (
        <Container>
          <ErrorLine message={error} />
        </Container>
      )}

      {SECTIONS.map((section, i) => {
        const models = data?.grouped[section.key] ?? []
        return (
          <section key={section.key} className={cn(i % 2 === 1 && 'bg-[#F5F4F1]')}>
            <Reveal>
              <Container className="py-[72px]">
                <h2 className="m-0 mb-[10px] font-serif text-[30px] font-semibold sm:text-[34px]">{section.title}</h2>
                <p className="m-0 mb-8 max-w-[720px] text-[18px] leading-[1.6] text-[#404040]">{section.text}</p>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-8">
                  {models.map((m) => (
                    <div key={m.id} className="flex flex-col gap-[10px] border-t-2 border-[#1A1A1A] pt-4">
                      <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#B23A1E]">
                        {m.where_label}
                      </span>
                      <h3 className="m-0 font-serif text-[22px] font-semibold leading-[1.25]">{m.name}</h3>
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
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-end gap-10 pb-[88px] pt-[72px]">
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
    </>
  )
}
