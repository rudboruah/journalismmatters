import { cn } from '@/lib/utils'

/** Neutral placeholder block used where the design shows a bracketed placeholder. */
export default function MockImage({
  label,
  className,
  aspect = 'aspect-[16/9]',
  tone = 'bg-[#EDEBE7] text-[#595959]',
  size = 'text-[14px]',
}: {
  label?: string
  className?: string
  aspect?: string
  tone?: string
  size?: string
}) {
  return (
    <div className={cn('flex items-center justify-center', aspect, tone, size, className)} role="img" aria-label={label ?? 'Image placeholder'}>
      {label}
    </div>
  )
}
