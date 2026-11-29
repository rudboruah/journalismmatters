import Logo from '@/components/Logo'
import { cn } from '@/lib/utils'

export function Brand({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const onDark = tone === 'dark'
  return (
    <div className="flex items-center gap-3">
      <Logo
        variant={onDark ? 'white' : 'colour'}
        decorative
        className="size-9"
      />
      <div className="leading-tight">
        <p
          className={cn(
            'font-serif text-[17px] font-medium tracking-tight',
            onDark ? 'text-ink-100' : 'text-ink-900',
          )}
        >
          Journalism Matters
        </p>
        <p
          className={cn(
            'text-[10px] font-medium uppercase tracking-[0.18em]',
            onDark ? 'text-ink-400' : 'text-ink-500',
          )}
        >
          Editorial Desk
        </p>
      </div>
    </div>
  )
}
