import { Link } from 'react-router-dom'
import { PageIntro } from '@/components/site/Reveal'
import { Container, ErrorLine, Eyebrow, Lede, PageH1 } from '@/components/site/ui'
import SubmitCta from '@/components/site/SubmitCta'
import { storyMeta } from '@/components/site/StoryCard'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi } from '@/lib/api'

const MERIDIANS = [-120, -60, 0, 60, 120]
const PARALLELS = [-60, -30, 0, 30, 60]

/** Equirectangular projection into a 0-100 percentage box. */
const project = (lat: number, lng: number) => ({ left: ((lng + 180) / 360) * 100, top: ((90 - lat) / 180) * 100 })

export default function MapPage() {
  const { data, error } = useFetch((s) => publicApi.stories({}, s), [])
  const stories = data?.stories ?? []
  const pinned = stories.filter((s) => s.lat !== null && s.lng !== null)

  return (
    <>
      <Container as="section" className="pb-10 pt-16 lg:pt-[88px]">
        <PageIntro>
          <Eyebrow>Map</Eyebrow>
          <PageH1>Journalism that mattered, everywhere</PageH1>
          <Lede>
            From national investigations to the local paper covering the council meeting, browse impact stories by
            country and region.
          </Lede>
        </PageIntro>
      </Container>

      <Container as="section" className="pb-[88px]">
        {error && <ErrorLine message={error} />}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-start gap-12">
          <div
            role="group"
            aria-label="World map showing where impact stories took place"
            className="relative aspect-[16/10] w-full overflow-hidden bg-[#EDEBE7] text-[#595959]"
          >
            {MERIDIANS.map((m) => (
              <span
                key={m}
                aria-hidden
                className="absolute inset-y-0 w-px bg-[#C7C7C7]/60"
                style={{ left: `${((m + 180) / 360) * 100}%` }}
              />
            ))}
            {PARALLELS.map((p) => (
              <span
                key={p}
                aria-hidden
                className="absolute inset-x-0 h-px bg-[#C7C7C7]/60"
                style={{ top: `${((90 - p) / 180) * 100}%` }}
              />
            ))}
            <span className="absolute bottom-3 left-4 text-[13px]">[Interactive world map of stories]</span>
            {pinned.map((s) => {
              const pos = project(s.lat as number, s.lng as number)
              return (
                <Link
                  key={s.id}
                  to={`/stories/${s.slug}`}
                  aria-label={`${s.title} (${s.country})`}
                  title={`${s.title} · ${s.country}`}
                  className="group absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
                >
                  <span className="block size-4 rounded-full border-2 border-white bg-[#B23A1E] shadow transition-transform group-hover:scale-125" />
                </Link>
              )
            })}
          </div>

          <div className="flex flex-col">
            <h2 className="m-0 mb-4 font-serif text-[30px] font-semibold sm:text-[36px]">Stories on the map</h2>
            <ul className="m-0 flex list-none flex-col border-t-2 border-[#1A1A1A] p-0">
              {stories.map((s) => (
                <li key={s.id} className="border-b border-[#E5E5E5]">
                  <Link to={`/stories/${s.slug}`} className="group flex flex-col gap-1 py-4 no-underline">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#B23A1E]">
                      {s.country} · {s.theme}
                    </span>
                    <span className="font-serif text-[22px] font-semibold leading-[1.25] group-hover:underline">
                      {s.title}
                    </span>
                    <span className="text-[15px] text-[#404040]">{storyMeta(s)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>

      <SubmitCta />
    </>
  )
}
