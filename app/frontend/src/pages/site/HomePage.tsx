import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Reveal from '@/components/site/Reveal'
import NewsletterForm from '@/components/site/NewsletterForm'
import StoryImage from '@/components/site/StoryImage'
import { Container, PrimaryButton, TextLink } from '@/components/site/ui'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi, type StorySummary } from '@/lib/api'

type Feed = 'latest' | 'popular'

const FEATURED_WHAT_CHANGED: Record<string, string> = {
  'potsdam-secret-meeting':
    'More than three million people joined pro-democracy protests, and a senior AfD aide who attended was ousted.',
}

function impactLine(story: StorySummary) {
  return FEATURED_WHAT_CHANGED[story.slug] ?? story.impact_summary
}

function metaLine(story: StorySummary) {
  return [story.outlet?.replace(/\s*\(.*\)\s*$/, ''), story.country, story.year_label]
    .filter(Boolean)
    .join(' · ')
}

function uniqueStories(stories: StorySummary[]) {
  return stories.filter((story, index, list) => list.findIndex((item) => item.slug === story.slug) === index)
}

function LeadStory({ story }: { story: StorySummary }) {
  return (
    <Link to={`/stories/${story.slug}`} className="group flex flex-col gap-3 no-underline">
      <StoryImage
        src={story.hero_image}
        alt={story.hero_alt}
        fallbackKey={story.slug || story.id}
        aspect="aspect-[16/10]"
        className="transition duration-500 group-hover:brightness-[0.96]"
      />
      <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.1em] text-[#B23A1E]">Impact</p>
      <h2 className="m-0 font-serif text-[32px] font-semibold leading-[1.12] tracking-[-0.02em] group-hover:underline sm:text-[40px]">
        {story.title}
      </h2>
      <p className="m-0 max-w-[40rem] text-[17px] leading-[1.55] text-[#404040]">
        <strong className="font-semibold text-[#1A1A1A]">What changed:</strong> {impactLine(story)}
      </p>
      <p className="m-0 text-[14px] text-[#595959]">{metaLine(story)}</p>
    </Link>
  )
}

function SecondaryStory({ story }: { story: StorySummary }) {
  return (
    <Link to={`/stories/${story.slug}`} className="group flex flex-col gap-2.5 no-underline">
      <StoryImage
        src={story.hero_image}
        alt={story.hero_alt}
        fallbackKey={story.slug || story.id}
        aspect="aspect-[16/10]"
        className="transition duration-500 group-hover:brightness-[0.96]"
      />
      <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#B23A1E]">Impact</p>
      <h3 className="m-0 font-serif text-[22px] font-semibold leading-[1.2] group-hover:underline sm:text-[24px]">
        {story.title}
      </h3>
      <p className="m-0 text-[15px] leading-[1.5] text-[#404040]">{impactLine(story)}</p>
      <p className="m-0 text-[13px] text-[#595959]">{metaLine(story)}</p>
    </Link>
  )
}

function ListStory({ story }: { story: StorySummary }) {
  return (
    <Link
      to={`/stories/${story.slug}`}
      className="group grid grid-cols-[minmax(0,1fr)_7.5rem] items-start gap-4 border-t border-[#E5E5E5] py-5 no-underline sm:grid-cols-[minmax(0,1fr)_9rem] sm:gap-6"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#B23A1E]">
          {[story.country, story.year_label].filter(Boolean).join(' · ')}
        </p>
        <h3 className="m-0 font-serif text-[22px] font-semibold leading-[1.2] group-hover:underline sm:text-[26px]">
          {story.title}
        </h3>
        <p className="m-0 text-[15px] leading-[1.5] text-[#404040]">
          <strong className="font-semibold text-[#1A1A1A]">What changed:</strong> {impactLine(story)}
        </p>
      </div>
      <StoryImage
        src={story.hero_image}
        alt={story.hero_alt}
        fallbackKey={story.slug || story.id}
        aspect="aspect-square"
        className="size-full"
      />
    </Link>
  )
}

export default function HomePage() {
  const [feed, setFeed] = useState<Feed>('latest')
  const latest = useFetch((s) => publicApi.stories({ sort: 'recent' }, s), [])
  const featured = useFetch((s) => publicApi.stories({ featured: true }, s), [])

  const stories = useMemo(() => {
    const recent = uniqueStories(latest.data?.stories ?? [])
    if (feed === 'latest') return recent
    const featuredSlugs = new Set((featured.data?.stories ?? []).map((story) => story.slug))
    return [...recent].sort((a, b) => {
      const af = featuredSlugs.has(a.slug) ? 0 : 1
      const bf = featuredSlugs.has(b.slug) ? 0 : 1
      if (af !== bf) return af - bf
      return 0
    })
  }, [feed, latest.data?.stories, featured.data?.stories])

  const lead = stories[0]
  const secondary = stories.slice(1, 3)
  const more = stories.slice(3, 9)

  return (
    <>
      <Container as="section" className="pb-8 pt-8 sm:pt-10">
        <div className="mb-6 flex items-baseline gap-4 border-b border-[#E5E5E5] pb-3">
          <button
            type="button"
            onClick={() => setFeed('latest')}
            className={`m-0 bg-transparent p-0 text-[15px] font-semibold ${
              feed === 'latest'
                ? 'underline decoration-[#B23A1E] decoration-2 underline-offset-[10px]'
                : 'text-[#595959] hover:text-[#1A1A1A]'
            }`}
          >
            Latest
          </button>
          <span aria-hidden className="text-[13px] text-[#BDBDBD]">
            /
          </span>
          <button
            type="button"
            onClick={() => setFeed('popular')}
            className={`m-0 bg-transparent p-0 text-[15px] font-semibold ${
              feed === 'popular'
                ? 'underline decoration-[#B23A1E] decoration-2 underline-offset-[10px]'
                : 'text-[#595959] hover:text-[#1A1A1A]'
            }`}
          >
            Most popular
          </button>
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(17rem,0.75fr)] lg:gap-12">
          <div className="grid gap-10 md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.85fr)] md:gap-8">
            {lead ? <LeadStory story={lead} /> : <div className="aspect-[16/10] bg-[#EFEDE8]" aria-hidden />}
            <div className="flex flex-col gap-10">
              {secondary.map((story) => (
                <SecondaryStory key={story.id} story={story} />
              ))}
            </div>
          </div>

          <aside className="flex flex-col gap-5 border-t border-[#E5E5E5] pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#595959]">
              Nominate reporting
            </p>
            <p className="m-0 font-serif text-[28px] font-semibold leading-[1.15]">
              Know a story that made a difference?
            </p>
            <p className="m-0 text-[15px] leading-[1.55] text-[#404040]">
              Newsrooms, journalists and readers can add cases where original reporting led to real change.
            </p>
            <div>
              <PrimaryButton to="/submit" accent>
                Submit a story
              </PrimaryButton>
            </div>
            <TextLink to="/research" className="text-[#1A1A1A]">
              Research &amp; data →
            </TextLink>
          </aside>
        </div>
      </Container>

      {more.length > 0 && (
        <Reveal>
          <Container as="section" className="pb-16 pt-4">
            <div className="mb-2 flex items-baseline justify-between gap-4">
              <h2 className="m-0 text-[15px] font-semibold">More impact stories</h2>
              <TextLink to="/stories">View all →</TextLink>
            </div>
            <div>
              {more.map((story) => (
                <ListStory key={story.id} story={story} />
              ))}
            </div>
          </Container>
        </Reveal>
      )}

      <Container as="section" className="border-t border-[#E5E5E5] py-14">
        <NewsletterForm />
      </Container>
    </>
  )
}
