import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { placeholderForKey } from '@/lib/placeholders'

/**
 * Story lead image with local placeholder fallback when src is missing or broken.
 */
export default function StoryImage({
  src,
  alt,
  fallbackKey,
  className,
  aspect = 'aspect-[16/9]',
}: {
  src?: string | null
  alt?: string | null
  /** Stable key (slug/id) so the same story keeps the same placeholder. */
  fallbackKey?: string | number | null
  className?: string
  aspect?: string
}) {
  const fallback = placeholderForKey(fallbackKey ?? alt ?? src)
  const [current, setCurrent] = useState(src || fallback)

  useEffect(() => {
    setCurrent(src || fallback)
  }, [src, fallback])

  return (
    <img
      src={current}
      alt={alt ?? ''}
      className={cn('block w-full bg-[#1A1A1A] object-cover', aspect, className)}
      onError={() => {
        if (current !== fallback) setCurrent(fallback)
      }}
    />
  )
}
