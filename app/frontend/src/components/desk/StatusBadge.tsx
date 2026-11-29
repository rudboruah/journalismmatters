import { Badge } from '@/components/ui/badge'
import { STATUS_LABELS, type StoryStatus, type SubmissionStatus } from '@/lib/api'

export function StatusDot({ className }: { className?: string }) {
  return <span aria-hidden className={`size-1.5 rounded-full bg-current opacity-70 ${className ?? ''}`} />
}

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  return (
    <Badge variant={status}>
      <StatusDot />
      {STATUS_LABELS[status]}
    </Badge>
  )
}

export function StoryStatusBadge({ status }: { status: StoryStatus }) {
  return (
    <Badge variant={status === 'published' ? 'published' : 'draft'}>
      <StatusDot />
      {status === 'published' ? 'Published' : 'Draft'}
    </Badge>
  )
}
