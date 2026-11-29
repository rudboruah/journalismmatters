import { cn } from '@/lib/utils'

/** Play affordance from the video design: filled circle with a triangle. */
export default function PlayButton({
  size = 'lg',
  tone = 'light',
  className,
}: {
  size?: 'lg' | 'sm'
  tone?: 'light' | 'dark'
  className?: string
}) {
  const large = size === 'lg'
  return (
    <span
      aria-hidden
      className={cn(
        'flex items-center justify-center rounded-full',
        large ? 'size-[84px]' : 'size-[52px]',
        tone === 'light' ? 'bg-white' : 'bg-[#1A1A1A]',
        className,
      )}
    >
      <span
        className="h-0 w-0 border-y-transparent"
        style={{
          borderTopWidth: large ? 16 : 10,
          borderBottomWidth: large ? 16 : 10,
          borderLeftWidth: large ? 26 : 16,
          borderLeftStyle: 'solid',
          borderLeftColor: tone === 'light' ? '#1A1A1A' : '#FFFFFF',
          borderTopStyle: 'solid',
          borderBottomStyle: 'solid',
          borderTopColor: 'transparent',
          borderBottomColor: 'transparent',
          marginLeft: large ? 6 : 4,
        }}
      />
    </span>
  )
}
