import { cn } from '@/lib/utils'

const SRC = {
  colour: '/logo/jm_colour.png',
  white: '/logo/jm_white.png',
} as const

type LogoVariant = keyof typeof SRC

interface LogoProps {
  /** `colour` for light grounds, `white` for dark grounds. */
  variant?: LogoVariant
  className?: string
  /** Decorative when paired with visible text; otherwise keep accessible name. */
  decorative?: boolean
  alt?: string
}

/** Journalism Matters mark from /public/logo. */
export default function Logo({
  variant = 'colour',
  className,
  decorative = false,
  alt = 'Journalism Matters',
}: LogoProps) {
  return (
    <img
      src={SRC[variant]}
      alt={decorative ? '' : alt}
      aria-hidden={decorative || undefined}
      draggable={false}
      className={cn('block size-9 object-contain', className)}
    />
  )
}
