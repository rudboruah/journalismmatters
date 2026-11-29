import { useState } from 'react'
import { Link } from 'react-router-dom'
import PlayButton from '@/components/site/PlayButton'
import { PageIntro } from '@/components/site/Reveal'
import ThemePills from '@/components/site/ThemePills'
import { Container, ErrorLine, Eyebrow, Lede, PageH1, TextLink } from '@/components/site/ui'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi } from '@/lib/api'

export default function VideoPage() {
  const [theme, setTheme] = useState('')
  const themes = useFetch((s) => publicApi.themes(s), [])
  const { data, error, loading } = useFetch((s) => publicApi.videos(theme, s), [theme])
  const featured = data?.featured

  return (
    <>
      <Container as="section" className="pb-12 pt-16 lg:pt-[88px]">
        <PageIntro>
          <Eyebrow>Video</Eyebrow>
          <PageH1>See the journalism, and the difference it made</PageH1>
          <Lede>
            Short films from newsrooms around the world: the reporters who bore witness, and the people and communities
            their work changed.
          </Lede>
        </PageIntro>
      </Container>

      <Container as="section" className="pb-16">
        <div className="flex flex-wrap items-center gap-10">
          <div
            role="img"
            aria-label="Featured video placeholder"
            className="relative flex aspect-[16/9] min-w-0 flex-[2_1_560px] items-center justify-center bg-[#1A1A1A]"
          >
            <PlayButton />
            <span className="absolute bottom-4 left-5 text-[14px] text-[#D4D4D4]">
              [Featured film · embedded from Vimeo · captions on]
            </span>
          </div>
          <div className="flex flex-[1_1_300px] flex-col gap-[14px]">
            <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.08em] text-[#B23A1E]">
              Featured · Defending democracy · Germany
            </p>
            <h2 className="m-0 font-serif text-[30px] font-semibold leading-[1.2]">
              {featured?.title ?? '[Inside the CORRECTIV investigation: video subject to permission]'}
            </h2>
            <p className="m-0 text-[17px] leading-[1.6] text-[#404040]">
              {featured?.meta ?? '[Short description of the film, its source and running time.]'}
            </p>
            <TextLink to={featured?.story_slug ? `/stories/${featured.story_slug}` : '/stories'}>
              Read the impact story →
            </TextLink>
          </div>
        </div>
      </Container>

      <Container as="section" className="pb-8">
        <ThemePills themes={(themes.data?.themes ?? []).map((t) => t.name)} active={theme} onSelect={setTheme} />
      </Container>

      <Container as="section" className="pb-[88px] pt-4">
        {error && <ErrorLine message={error} />}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-x-8 gap-y-10">
          {(data?.videos ?? []).map((v) => {
            const card = (
              <>
                <span className="relative flex aspect-[16/9] items-center justify-center bg-[#EDEBE7]">
                  <PlayButton size="sm" tone="dark" />
                  <span className="absolute bottom-[10px] right-[10px] bg-[#1A1A1A] px-[7px] py-[3px] text-[12px] text-white">
                    {v.length_label}
                  </span>
                </span>
                <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#B23A1E]">{v.theme}</span>
                <span className="font-serif text-[22px] font-semibold leading-[1.25]">{v.title}</span>
                <span className="text-[15px] text-[#404040]">{v.meta}</span>
              </>
            )
            const cls = 'flex flex-col gap-3 no-underline'
            return v.story_slug ? (
              <Link key={v.id} to={`/stories/${v.story_slug}`} className={cls}>
                {card}
              </Link>
            ) : (
              <div key={v.id} className={cls}>
                {card}
              </div>
            )
          })}
        </div>
        {!loading && data && data.videos.length === 0 && (
          <p className="m-0 py-6 text-[16px] text-[#595959]">No videos in this theme yet.</p>
        )}
      </Container>

      <section className="bg-[#F5F4F1]">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-end gap-10 py-[72px]">
          <div className="flex flex-col gap-3">
            <h2 className="m-0 font-serif text-[30px] font-semibold sm:text-[34px]">Newsrooms: share your footage</h2>
            <p className="m-0 text-[18px] leading-[1.6] text-[#404040]">
              If your reporting changed something, we would like to help tell that story on film. All videos are used
              with the newsroom’s permission and fully credited.
            </p>
          </div>
          <div>
            <a
              href="mailto:contact@journalismmatters.world"
              className="inline-block rounded-[4px] bg-[#B23A1E] px-[22px] py-[14px] font-medium text-white no-underline"
            >
              Get in touch
            </a>
          </div>
        </Container>
      </section>
    </>
  )
}
