import { useEffect, useId, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import StoryCard from '@/components/site/StoryCard'
import SubmitCta from '@/components/site/SubmitCta'
import ThemePills from '@/components/site/ThemePills'
import { PageIntro } from '@/components/site/Reveal'
import { Container, ErrorLine, Eyebrow, Lede, PageH1 } from '@/components/site/ui'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi, type PublicStoryFilters } from '@/lib/api'

const REGIONS = ['Europe', 'North America', 'Africa', 'Asia-Pacific', 'Latin America', 'Middle East']
const NEWSROOMS = ['Local', 'Regional', 'National', 'Nonprofit']
const IMPACTS = [
  'Policy or law change',
  'Official investigation',
  'Resignation or accountability',
  'Civic mobilisation',
  'Clean-up or remedy',
]
const SORTS: { label: string; value: NonNullable<PublicStoryFilters['sort']> }[] = [
  { label: 'Most recent', value: 'recent' },
  { label: 'Oldest', value: 'oldest' },
  { label: 'Country (A–Z)', value: 'country' },
]

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { label: string; value: string }[]
}) {
  const id = useId()
  return (
    <div className="flex flex-[1_1_200px] flex-col gap-[6px]">
      <label htmlFor={id} className="text-[14px] font-semibold">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-12 w-full rounded-[4px] border border-[#8C8C8C] bg-white px-3 text-[16px]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

export default function ImpactStoriesPage() {
  const [params, setParams] = useSearchParams()
  const searchId = useId()

  const theme = params.get('theme') ?? ''
  const region = params.get('region') ?? ''
  const newsroom = params.get('newsroom') ?? ''
  const impact = params.get('impact') ?? ''
  const sort = (params.get('sort') as PublicStoryFilters['sort']) ?? 'recent'
  const q = params.get('q') ?? ''

  const [draft, setDraft] = useState(q)
  useEffect(() => setDraft(q), [q])

  function update(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value && !(key === 'sort' && value === 'recent')) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  function onSearch(e: FormEvent) {
    e.preventDefault()
    update('q', draft.trim())
  }

  const themes = useFetch((s) => publicApi.themes(s), [])
  const stories = useFetch(
    (s) => publicApi.stories({ theme, region, newsroom, impact, sort, q }, s),
    [theme, region, newsroom, impact, sort, q],
  )

  const total = stories.data?.total

  return (
    <>
      <Container as="section" className="pb-10 pt-16 lg:pt-[88px]">
        <PageIntro>
          <Eyebrow>Impact stories</Eyebrow>
          <PageH1>Journalism that bore witness, and what changed</PageH1>
          <Lede>
            Search and browse documented cases of independent public interest journalism making a difference, by theme,
            country, type of newsroom and type of impact.
          </Lede>
        </PageIntro>
      </Container>

      <Container as="section" className="flex flex-col gap-6 pb-8">
        <form role="search" onSubmit={onSearch} className="flex flex-col gap-2">
          <label htmlFor={searchId} className="text-[15px] font-semibold">
            Search impact stories
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id={searchId}
              type="search"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="e.g. pollution, elections, local council, Germany"
              className="min-h-[52px] min-w-0 flex-[1_1_320px] rounded-[4px] border border-[#8C8C8C] bg-white px-4 text-[17px]"
            />
            <button
              type="submit"
              className="min-h-[52px] cursor-pointer rounded-[4px] border-0 bg-[#1A1A1A] px-[26px] font-medium text-white"
            >
              Search
            </button>
          </div>
        </form>

        <ThemePills
          themes={(themes.data?.themes ?? []).map((t) => t.name)}
          active={theme}
          onSelect={(v) => update('theme', v)}
        />

        <div className="flex flex-wrap gap-4">
          <Select
            label="Region"
            value={region}
            onChange={(v) => update('region', v)}
            options={[{ label: 'All regions', value: '' }, ...REGIONS.map((r) => ({ label: r, value: r }))]}
          />
          <Select
            label="Type of newsroom"
            value={newsroom}
            onChange={(v) => update('newsroom', v)}
            options={[{ label: 'All newsrooms', value: '' }, ...NEWSROOMS.map((r) => ({ label: r, value: r }))]}
          />
          <Select
            label="Type of impact"
            value={impact}
            onChange={(v) => update('impact', v)}
            options={[{ label: 'All impact types', value: '' }, ...IMPACTS.map((r) => ({ label: r, value: r }))]}
          />
          <Select
            label="Sort by"
            value={sort ?? 'recent'}
            onChange={(v) => update('sort', v)}
            options={SORTS}
          />
        </div>
      </Container>

      <Container as="section" className="border-t border-[#E5E5E5] pb-[88px] pt-4">
        <p className="mb-7 mt-6 text-[15px] text-[#595959]" role="status" aria-live="polite">
          {total !== undefined && `Showing ${total} ${total === 1 ? 'story' : 'stories'}`}
        </p>
        {stories.error && <ErrorLine message={stories.error} />}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-x-8 gap-y-12">
          {stories.data?.stories.map((s) => (
            <StoryCard key={s.id} story={s} variant="image" />
          ))}
        </div>
        {total === 0 && (
          <p className="m-0 py-10 text-[18px] text-[#404040]">
            No stories match these filters. Try removing a filter or searching for something broader.
          </p>
        )}
      </Container>

      <SubmitCta />
    </>
  )
}
