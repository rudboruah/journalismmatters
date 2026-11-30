import { useState } from 'react'
import { countryFlagUrl } from '@/lib/countries'
import { cn } from '@/lib/utils'

export function CountryFlag({
  country,
  className,
  title,
}: {
  country: string | null | undefined
  className?: string
  title?: string
}) {
  const [failed, setFailed] = useState(false)
  const src = countryFlagUrl(country, 40)
  if (!src || failed) return null

  return (
    <img
      src={src}
      alt=""
      title={title || country || undefined}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={cn(
        'inline-block h-3 w-auto shrink-0 rounded-[1px] object-cover opacity-80 grayscale contrast-125',
        className,
      )}
    />
  )
}
