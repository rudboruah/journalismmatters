import { Link, useParams } from 'react-router-dom'
import ImpactJourneyTimeline from '@/components/site/ImpactJourneyTimeline'
import StoryCard from '@/components/site/StoryCard'
import StoryImage from '@/components/site/StoryImage'
import { Container, ErrorLine, LoadingLine, OutlineButton, TextLink } from '@/components/site/ui'
import Reveal from '@/components/site/Reveal'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi } from '@/lib/api'

const bodyP = 'm-0 text-[17px] leading-[1.7] text-[#262626] sm:text-[19px]'
const h2 = 'm-0 font-serif text-[30px] font-semibold'

export default function StoryPage() {
  const { slug = '' } = useParams()
  const { data, error, errorStatus, loading } = useFetch((s) => publicApi.story(slug, s), [slug])

  if (loading && !data) {
    return (
      <Container>
        <LoadingLine />
      </Container>
    )
  }
  if (error || !data) {
    return (
      <Container className="py-16">
        <ErrorLine message={errorStatus === 404 ? 'We could not find that story.' : (error ?? 'Something went wrong')} />
        <TextLink to="/stories">← All impact stories</TextLink>
      </Container>
    )
  }

  const { story, related } = data
  const eyebrow = [story.theme, story.country, story.year_label].filter(Boolean).join(' · ')

  return (
    <>
      <article>
        <Container className="flex flex-col gap-5 pb-10 pt-12 lg:pt-16">
          <div className="flex max-w-[880px] flex-col gap-5">
            <nav aria-label="Breadcrumb" className="text-[14px] text-[#595959]">
              <Link to="/" className="underline">Home</Link> /{' '}
              <Link to="/stories" className="underline">Impact Stories</Link> /{' '}
              <Link to={`/stories?theme=${encodeURIComponent(story.theme)}`} className="underline">{story.theme}</Link>
            </nav>
            <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#B23A1E]">{eyebrow}</p>
            <h1 className="m-0 font-serif text-[38px] font-normal leading-[1.05] tracking-[-0.02em] sm:text-[52px] lg:text-[60px]">
              {story.title}
            </h1>
            <p className="m-0 text-[19px] leading-[1.55] text-[#404040] sm:text-[21px]">{story.lede}</p>
            {story.byline && <p className="m-0 text-[14px] text-[#595959]">{story.byline}</p>}
          </div>
        </Container>

        <Container>
          <figure className="m-0 flex flex-col gap-[10px]">
            <StoryImage
              src={story.hero_image}
              alt={story.hero_alt}
              fallbackKey={story.slug || story.id}
            />
            {story.hero_caption && <figcaption className="text-[14px] text-[#595959]">{story.hero_caption}</figcaption>}
          </figure>
        </Container>

        <Container className="flex flex-wrap items-start gap-14 pb-20 pt-14">
          <aside aria-label="Story facts" className="flex flex-[1_1_280px] flex-col border-t-2 border-[#1A1A1A]">
            {story.facts.map((f) => (
              <div key={f.label} className="flex flex-col gap-1 border-b border-[#E5E5E5] py-[14px]">
                <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#595959]">{f.label}</span>
                <span className="text-[16px] leading-[1.45]">{f.value}</span>
              </div>
            ))}
            {story.original_url && (
              <a href={story.original_url} target="_blank" rel="noreferrer" className="mt-5 font-medium underline underline-offset-2">
                Read the original reporting →
              </a>
            )}
            {story.secondary_link_url && (
              <a
                href={story.secondary_link_url}
                target="_blank"
                rel="noreferrer"
                className="mt-[10px] font-medium underline underline-offset-2"
              >
                {story.secondary_link_label ?? 'Further reading'} →
              </a>
            )}
          </aside>

          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-10">
            {story.bearing_witness.length > 0 && (
              <section className="flex flex-col gap-4">
                <h2 className={h2}>Bearing witness</h2>
                {story.bearing_witness.map((p, i) => (
                  <p key={i} className={bodyP}>{p}</p>
                ))}
              </section>
            )}

            <ImpactJourneyTimeline slug={story.slug} />

            {story.what_changed.length > 0 && (
              <section className="flex flex-col gap-4 bg-[#F5F4F1] p-6 sm:p-8">
                <h2 className={h2}>What changed</h2>
                <ol className="m-0 flex list-decimal flex-col gap-3 pl-[22px] text-[18px] leading-[1.6] text-[#262626]">
                  {story.what_changed.map((c, i) => (
                    <li key={i}>
                      <strong className="font-bold">{c.title}</strong> {c.text}
                    </li>
                  ))}
                </ol>
                {story.what_changed_note && (
                  <p className="m-0 text-[15px] leading-[1.55] text-[#404040]">{story.what_changed_note}</p>
                )}
              </section>
            )}

            {(story.why_it_mattered.length > 0 || story.quote_text) && (
              <section className="flex flex-col gap-4">
                <h2 className={h2}>Why it mattered</h2>
                {story.why_it_mattered.map((p, i) => (
                  <p key={i} className={bodyP}>{p}</p>
                ))}
                {story.quote_text && (
                  <blockquote className="m-0 mt-2 flex flex-col gap-3 p-0">
                    <p className="m-0 font-serif text-[26px] leading-[1.3] sm:text-[30px]">{story.quote_text}</p>
                    {story.quote_attribution && (
                      <footer className="text-[15px] text-[#595959]">{story.quote_attribution}</footer>
                    )}
                  </blockquote>
                )}
              </section>
            )}

            {story.newsroom_today && (
              <section className="flex flex-col gap-4 border-t border-[#E5E5E5] pt-8">
                <h2 className="m-0 font-serif text-[24px] font-semibold">The newsroom today</h2>
                <p className="m-0 text-[17px] leading-[1.65] text-[#404040]">{story.newsroom_today}</p>
                {story.support_url && (
                  <div>
                    <OutlineButton href={story.support_url}>{story.support_label ?? 'Support this newsroom'} →</OutlineButton>
                  </div>
                )}
              </section>
            )}
          </div>
        </Container>
      </article>

      {related.length > 0 && (
        <Reveal>
          <section className="border-t border-[#E5E5E5]">
            <Container className="pb-[88px] pt-16">
              <div className="mb-7 flex flex-wrap items-baseline justify-between gap-4">
                <h2 className="m-0 font-serif text-[28px] font-semibold sm:text-[32px]">More impact stories</h2>
                <TextLink to="/stories">All stories →</TextLink>
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-8">
                {related.slice(0, 3).map((s) => (
                  <StoryCard key={s.id} story={s} titleSize="text-[22px]" />
                ))}
              </div>
            </Container>
          </section>
        </Reveal>
      )}
    </>
  )
}
