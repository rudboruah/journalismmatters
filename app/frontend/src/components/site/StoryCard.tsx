import { Link } from 'react-router-dom'
import type { StorySummary } from '@/lib/api'
import { cn } from '@/lib/utils'
import MockImage from './MockImage'

export const storyMeta = (s: Pick<StorySummary, 'outlet' | 'country' | 'year_label'>) =>
  [s.outlet, s.country, s.year_label].filter(Boolean).join(' · ')

/**
 * "top": ruled card used on the homepage and "More impact stories".
 * "image": lead-image card used on the Impact Stories browse page.
 */
export default function StoryCard({
  story,
  variant = 'top',
  titleSize = 'text-[24px]',
}: {
  story: StorySummary
  variant?: 'top' | 'image'
  titleSize?: string
}) {
  const meta = storyMeta(story)
  const impact = (
    <>
      <strong className="font-semibold text-[#1A1A1A]">Impact:</strong> {story.impact_summary}
    </>
  )

  if (variant === 'image') {
    return (
      <Link to={`/stories/${story.slug}`} className="group flex flex-col gap-3 no-underline">
        {story.hero_image ? (
          <img
            src={story.hero_image}
            alt={story.hero_alt ?? ''}
            className="block aspect-[16/9] w-full bg-[#1A1A1A] object-cover"
          />
        ) : (
          <MockImage label="[Lead image]" />
        )}
        <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#B23A1E]">{story.theme}</span>
        <span className={cn('font-serif font-semibold leading-[1.2] group-hover:underline', titleSize)}>{story.title}</span>
        <span className="text-[15px] leading-[1.5] text-[#404040]">{meta}</span>
        <span className="text-[15px] leading-[1.5] text-[#404040]">{impact}</span>
      </Link>
    )
  }

  return (
    <Link
      to={`/stories/${story.slug}`}
      className="group flex flex-col gap-3 border-t-2 border-[#1A1A1A] pt-4 no-underline"
    >
      <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#B23A1E]">{story.theme}</p>
      <h3 className={cn('m-0 font-serif font-semibold leading-[1.2] group-hover:underline', titleSize)}>{story.title}</h3>
      <p className="m-0 text-[15px] leading-[1.5] text-[#404040]">{meta}</p>
      <p className="m-0 text-[15px] leading-[1.5] text-[#404040]">{impact}</p>
      <span className="text-[15px] font-medium">Read the story →</span>
    </Link>
  )
}
