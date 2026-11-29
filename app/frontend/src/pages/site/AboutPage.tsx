import Reveal, { PageIntro } from '@/components/site/Reveal'
import MockImage from '@/components/site/MockImage'
import { Container, ErrorLine, Eyebrow, Lede, PageH1 } from '@/components/site/ui'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi } from '@/lib/api'

const h2 = 'm-0 font-serif text-[26px] font-semibold sm:text-[30px]'
const p = 'm-0 text-[17px] leading-[1.65] text-[#404040]'

export default function AboutPage() {
  const { data, error } = useFetch((s) => publicApi.about(s), [])

  return (
    <>
      <Container as="section" className="pb-16 pt-16 lg:pt-[88px]">
        <PageIntro>
          <Eyebrow>About us</Eyebrow>
          <PageH1>Documenting what independent journalism does for democracy</PageH1>
          <Lede>
            Journalism Matters is an independent, nonprofit initiative. We record the civic impact of original,
            independent public interest journalism around the world, show what we risk losing as its business models
            fail, and help make the case for new ways to sustain it.
          </Lede>
        </PageIntro>
      </Container>

      <section className="bg-[#F5F4F1]">
        <Container className="py-20">
          <h2 className="m-0 mb-9 font-serif text-[30px] font-semibold sm:text-[36px]">Our objects</h2>
          {error && <ErrorLine message={error} />}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-8">
            {(data?.objects ?? []).map((o) => (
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
        <Container as="section" className="pb-10 pt-[88px]">
          <div id="board" className="scroll-mt-6" />
          <h2 className="m-0 mb-3 font-serif text-[30px] font-semibold sm:text-[36px]">Board of Directors</h2>
          <p className="m-0 mb-9 max-w-[720px] text-[18px] leading-[1.6] text-[#404040]">
            Our founding board brings together decades of experience leading news organisations in Europe and the United
            States.
          </p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-10">
            {(data?.board ?? []).map((b) => (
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
        className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-12 pb-[88px] pt-12"
      >
        <div className="flex flex-col gap-4">
          <h2 className={h2}>Advisory Board</h2>
          <p className={p}>
            An Advisory Board of journalists, publishers and experts from around the world will provide informal
            strategic guidance. Members will be announced in [month year].
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <h2 className={h2}>Independence and funding</h2>
          <p className={p}>
            Journalism Matters is editorially independent. Funders have no say in which stories we feature, and we will
            publish a list of our funders and the support they provide. [Funding policy to be confirmed by the Board.]
          </p>
        </div>
      </Container>

      <section className="border-t border-[#E5E5E5]">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-12 pb-[88px] pt-16">
          <div className="flex flex-col gap-4">
            <h2 className={h2}>Governance</h2>
            <p className={p}>
              Journalism Matters is the public name of Journalism Matters Limited, a company limited by guarantee
              registered in England and Wales (company number [NUMBER]). It is governed by its Board of Directors, which
              oversees strategy, governance and remuneration.
            </p>
            <p className={p}>Registered office: 17 Barnsbury Street, London N1 1PW.</p>
          </div>
          <div id="contact" className="flex scroll-mt-6 flex-col gap-4">
            <h2 className={h2}>Get in touch</h2>
            <p className={p}>Newsrooms, funders and partners are welcome to contact us.</p>
            <p className="m-0 text-[17px]">
              <a href="mailto:contact@journalismmatters.world" className="underline">
                [contact@journalismmatters.world]
              </a>
            </p>
          </div>
        </Container>
      </section>
    </>
  )
}
