import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

interface Item {
  label: string
  value: string
}

/**
 * Two variants matching the design:
 * - "link": homepage "Explore by theme", larger outlined links.
 * - "filter": compact pills with an active (filled) state.
 */
export default function ThemePills({
  themes,
  variant = 'filter',
  active,
  onSelect,
  allLabel = 'All',
  showAll = true,
  className,
}: {
  themes: string[]
  variant?: 'link' | 'filter'
  active?: string
  onSelect?: (value: string) => void
  allLabel?: string
  showAll?: boolean
  className?: string
}) {
  if (variant === 'link') {
    return (
      <div className={cn('flex flex-wrap gap-3', className)}>
        {themes.map((t) => (
          <Link
            key={t}
            to={`/stories?theme=${encodeURIComponent(t)}`}
            className="rounded-full border border-[#C7C7C7] px-[22px] py-3 text-[16px] font-medium no-underline transition-colors hover:border-[#1A1A1A]"
          >
            {t}
          </Link>
        ))}
      </div>
    )
  }

  const items: Item[] = [...(showAll ? [{ label: allLabel, value: '' }] : []), ...themes.map((t) => ({ label: t, value: t }))]
  return (
    <div className={cn('flex flex-wrap gap-[10px]', className)} role="group" aria-label="Filter by theme">
      {items.map((item) => {
        const isActive = (active ?? '') === item.value
        return (
          <button
            key={item.label}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect?.(item.value)}
            className={cn(
              'cursor-pointer rounded-full border px-[18px] py-[10px] text-[15px] font-medium transition-colors',
              isActive
                ? 'border-[#1A1A1A] bg-[#1A1A1A] text-white'
                : 'border-[#C7C7C7] bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
