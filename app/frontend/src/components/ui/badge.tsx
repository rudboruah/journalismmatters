import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-4 transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        outline: 'border-border-strong bg-transparent text-muted-foreground',
        destructive: 'border-destructive/30 bg-destructive/10 text-destructive',
        // Submission / story statuses
        new: 'border-amber-300/70 bg-amber-100/70 text-amber-900',
        in_review: 'border-blue-300/70 bg-blue-100/70 text-blue-900',
        needs_info: 'border-orange-300/70 bg-orange-100/70 text-orange-900',
        accepted: 'border-green-300/70 bg-green-100/70 text-green-900',
        rejected: 'border-zinc-300/80 bg-zinc-200/60 text-zinc-600',
        published: 'border-accent/30 bg-accent/10 text-accent',
        draft: 'border-border-strong bg-muted text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
