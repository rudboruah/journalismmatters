import { Link } from 'react-router-dom'
import Reveal, { PageIntro } from '@/components/site/Reveal'
import MockImage from '@/components/site/MockImage'
import NewsletterForm from '@/components/site/NewsletterForm'
import PlayButton from '@/components/site/PlayButton'
import StoryCard from '@/components/site/StoryCard'
import StoryImage from '@/components/site/StoryImage'
import ThemePills from '@/components/site/ThemePills'
import { Container, Eyebrow, OutlineButton, PrimaryButton, SectionTitle, TextLink } from '@/components/site/ui'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi } from '@/lib/api'
import { PLACEHOLDER_IMAGES } from '@/lib/placeholders'

const HOME_IMAGE = '/assets/homepage/29115da0-39f7-4b28-96b4-7507774c0696.jpg'

const FEATURED_WHAT_CHANGED: Record<string, string> = {
  'potsdam-secret-meeting':
    'Some of Germany’s largest pro-democracy protests in recent history, with more than three million people on the streets.',
}

/** Homepage card order matches the design screenshots. */
const HOME_STORY_ORDER = [
  'potsdam-secret-meeting',
  'bickershaw-illegal-waste',
  'poisoned-tampa-lead',
]

export default function HomePage() {
  const featured = useFetch((s) => publicApi.stories({ featured: true }, s), [])
  const latest = useFetch((s) => publicApi.stories({ sort: 'recent' }, s), [])
  const themes = useFetch((s) => publicApi.themes(s), [])

  const lead = featured.data?.stories[0]
  const latestStories = [...(latest.data?.stories ?? [])]
    .sort((a, b) => {
      const ai = HOME_STORY_ORDER.indexOf(a.slug)
      const bi = HOME_STORY_ORDER.indexOf(b.slug)
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi)
    })
    .slice(0, 3)
  const themeNames = (themes.data?.themes ?? []).map((t) => t.name)
  const featuredOutlet = lead?.outlet?.replace(/\s*\(.*\)\s*$/, '') ?? ''

  return (
    <>
      <section>
        <Container className="grid items-end gap-16 pb-20 pt-16 lg:grid-cols-2 lg:pt-24">
          <PageIntro className="gap-7">
            <Eyebrow>Bearing witness · Making a difference</Eyebrow>
            <h1 className="m-0 font-serif text-[40px] font-normal leading-[1.05] tracking-[-0.02em] sm:text-[52px] lg:text-[60px]">
              Why original, independent public interest journalism matters
            </h1>
            <p className="m-0 max-w-[560px] text-[20px] leading-[1.55] text-[#404040]">
              Independent reporters go where others cannot, and record what the powerful would rather stay unseen. That
              witness creates the record, and often the change: laws rewritten, officials held to account, communities
              protected. Journalism Matters documents both, and shows what we stand to lose if this journalism
              disappears.
            </p>
            <div className="flex flex-wrap gap-3">
              <PrimaryButton to="/stories">Explore the stories</PrimaryButton>
              <OutlineButton to="/why-it-matters">Why it matters</OutlineButton>
            </div>
          </PageIntro>
          <Reveal delay={0.12}>
            {lead ? (
              <Link to={`/stories/${lead.slug}`} className="flex flex-col gap-4 no-underline">
                <StoryImage
                  src={HOME_IMAGE}
                  alt="Collage of the villa near Potsdam where the November 2023 meeting took place"
                  fallbackKey={lead.slug || PLACEHOLDER_IMAGES[0]}
                />
                <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.08em] text-[#595959]">
                  Featured · {featuredOutlet} · {lead.country}
                </p>
                <h2 className="m-0 font-serif text-[30px] font-semibold leading-[1.15]">{lead.title}</h2>
                <p className="m-0 text-[16px] leading-[1.5] text-[#404040]">
                  <strong className="font-semibold text-[#1A1A1A]">What changed:</strong>{' '}
                  {FEATURED_WHAT_CHANGED[lead.slug] ?? lead.impact_summary}
                </p>
              </Link>
            ) : (
              <div aria-hidden className="flex flex-col gap-4">
                <div className="aspect-[16/9] w-full bg-[#EDEBE7]" />
                <div className="h-3 w-2/5 bg-[#EDEBE7]" />
                <div className="h-8 w-4/5 bg-[#EDEBE7]" />
                <div className="h-12 w-full bg-[#EDEBE7]" />
              </div>
            )}
          </Reveal>
        </Container>
      </section>

      <section className="bg-[#1A1A1A] text-white">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-12 py-[88px]">
          <h2 className="m-0 font-serif text-[36px] font-normal leading-[1.1] sm:text-[44px]">
            Independent journalism is in crisis.
          </h2>
          <div className="flex flex-col gap-5 text-[18px] leading-[1.6] text-[#D4D4D4]">
            <p className="m-0">
              The business models that sustained public interest reporting are under great strain, and local and
              regional newsrooms are closing fastest.
            </p>
            <p className="m-0">
              Every story on this site is evidence of what that journalism does for democracy. Together they make the
              case for why it must survive.
            </p>
            <Link to="/why-it-matters" className="font-medium text-white underline underline-offset-2">
              Read why it matters →
            </Link>
          </div>
        </Container>
      </section>

      <Reveal>
        <Container as="section" className="pb-10 pt-[88px]">
          <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4">
            <SectionTitle>Latest impact stories</SectionTitle>
            <TextLink to="/stories">View all stories →</TextLink>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-8">
            {latestStories.map((s) => (
              <StoryCard key={s.id} story={s} />
            ))}
          </div>
        </Container>
      </Reveal>

      <Reveal>
        <Container as="section" className="py-16">
          <SectionTitle className="mb-8">Explore by theme</SectionTitle>
          <ThemePills variant="link" themes={themeNames} />
        </Container>
      </Reveal>

      <Reveal>
        <Container as="section" className="pb-[88px] pt-6">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-center gap-12">
            <MockImage label="[Interactive world map of stories]" aspect="aspect-[16/10]" />
            <div className="flex flex-col gap-5">
              <SectionTitle>Journalism that mattered, everywhere</SectionTitle>
              <p className="m-0 text-[18px] leading-[1.6] text-[#404040]">
                From national investigations to the local paper covering the council meeting, browse impact stories by
                country and region.
              </p>
              <TextLink to="/map">Open the map →</TextLink>
            </div>
          </div>
        </Container>
      </Reveal>

      <Reveal>
        <Container as="section" className="pb-[88px] pt-6">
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

      <section className="bg-[#F5F4F1]">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-12 py-[88px]">
          <div className="flex flex-col gap-5">
            <Eyebrow>Sustaining journalism</Eyebrow>
            <h2 className="m-0 font-serif text-[34px] font-normal leading-[1.12] sm:text-[40px]">
              New ways to fund the journalism democracy depends on.
            </h2>
          </div>
          <div className="flex flex-col gap-5 text-[18px] leading-[1.6] text-[#404040]">
            <p className="m-0">
              We bring together publishers, funders and policymakers to share what works: public, private and
              philanthropic models, with a particular focus on local and regional journalism.
            </p>
            <TextLink to="/sustaining" className="text-[#1A1A1A]">
              Explore funding models around the world →
            </TextLink>
          </div>
        </Container>
      </section>

      <Container
        as="section"
        className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-end gap-12 py-[88px]"
      >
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
        <NewsletterForm />
      </Container>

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
