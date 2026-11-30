import { useEffect } from 'react'
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type Variants,
} from 'framer-motion'
import { ArrowRight, ArrowUpRight, Inbox } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDesk } from '@/components/desk/desk-context'
import { EmptyState, ErrorState } from '@/components/desk/EmptyState'
import { PageHeader } from '@/components/desk/PageHeader'
import { StatusBadge } from '@/components/desk/StatusBadge'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { STATUS_LABELS, SUBMISSION_STATUSES, type DeskStats, type SubmissionStatus } from '@/lib/api'
import { cn, timeAgo } from '@/lib/utils'

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } },
}
const item: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } },
}

/** Editorial ink scale — matches public JM palette. */
const PIPELINE_COLORS: Record<SubmissionStatus, string> = {
  new: 'bg-border-strong',
  in_review: 'bg-ink-400',
  needs_info: 'bg-ink-600',
  accepted: 'bg-ink-800',
  rejected: 'bg-ink-200',
}

function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Working late'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function AnimatedNumber({ value }: { value: number }) {
  const motionValue = useMotionValue(0)
  const text = useTransform(motionValue, (v) => Math.round(v).toLocaleString())
  useEffect(() => {
    const controls = animate(motionValue, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1] })
    return () => controls.stop()
  }, [value, motionValue])
  return <motion.span>{text}</motion.span>
}

interface StatCardProps {
  label: string
  value: number
  hint: string
  to?: string
}

function StatCard({ label, value, hint, to }: StatCardProps) {
  const body = (
    <Card className="group relative flex h-full flex-col justify-between overflow-hidden p-5 transition-shadow duration-300 group-hover:shadow-lift">
      <div className="flex items-start justify-between">
        <p className="eyebrow">{label}</p>
        {to && (
          <ArrowUpRight
            className="size-3.5 text-muted-foreground/0 transition-all duration-300 group-hover:text-muted-foreground"
            strokeWidth={1.6}
          />
        )}
      </div>
      <div className="mt-6">
        <p className="font-serif text-[2.9rem] font-medium leading-none tracking-[-0.03em] tabular-nums">
          <AnimatedNumber value={value} />
        </p>
        <p className="mt-3 text-[12px] text-muted-foreground">{hint}</p>
      </div>
    </Card>
  )
  return (
    <motion.div variants={item} whileHover={{ y: -3 }} transition={{ duration: 0.25 }} className="group">
      {to ? (
        <Link to={to} className="block h-full rounded-xl focus-visible:outline-offset-4">
          {body}
        </Link>
      ) : (
        body
      )}
    </motion.div>
  )
}

function StatCardSkeleton() {
  return (
    <Card className="p-5">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-8 h-11 w-16" />
      <Skeleton className="mt-4 h-3 w-32" />
    </Card>
  )
}

function Pipeline({ stats }: { stats: DeskStats }) {
  const { by_status, total } = stats.submissions
  return (
    <Card className="p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="font-serif text-xl font-medium tracking-tight">Pipeline</h2>
        <p className="text-[12px] text-muted-foreground tabular-nums">{total} total</p>
      </div>

      <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-muted">
        {total > 0 &&
          SUBMISSION_STATUSES.map((s, i) =>
            by_status[s] > 0 ? (
              <motion.div
                key={s}
                title={`${STATUS_LABELS[s]}: ${by_status[s]}`}
                className={cn('h-full border-r border-card last:border-r-0', PIPELINE_COLORS[s])}
                initial={{ width: 0 }}
                animate={{ width: `${(by_status[s] / total) * 100}%` }}
                transition={{ duration: 0.9, delay: 0.2 + i * 0.05, ease: [0.16, 1, 0.3, 1] }}
              />
            ) : null,
          )}
      </div>

      <ul className="mt-5 space-y-1">
        {SUBMISSION_STATUSES.map((s) => (
          <li key={s}>
            <Link
              to={`/desk/submissions?status=${s}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md px-1 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className={cn('size-2 shrink-0 rounded-full', PIPELINE_COLORS[s])} />
                <span className="truncate">{STATUS_LABELS[s]}</span>
              </span>
              <span className="min-w-[1.5rem] text-right tabular-nums text-foreground">
                {by_status[s]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Attention({ stats }: { stats: DeskStats }) {
  const rows = [
    { label: 'Assigned to you', value: stats.submissions.assigned_to_me, to: '/desk/submissions?assigned_to=me' },
    { label: 'Open and unassigned', value: stats.submissions.unassigned, to: '/desk/submissions?assigned_to=unassigned' },
    { label: 'Received in the last 7 days', value: stats.submissions.new_last_7_days, to: '/desk/submissions' },
  ]
  return (
    <Card className="p-6">
      <h2 className="font-serif text-xl font-medium tracking-tight">Needs attention</h2>
      <ul className="mt-3 divide-y divide-border">
        {rows.map((r) => (
          <li key={r.label}>
            <Link
              to={r.to}
              className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 text-[13px] transition-colors hover:text-foreground"
            >
              <span className="min-w-0 truncate text-muted-foreground group-hover:text-foreground">
                {r.label}
              </span>
              <span className="flex items-center gap-2 font-serif text-lg tabular-nums">
                {r.value}
                <ArrowRight className="size-3.5 -translate-x-1 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function RecentSubmissions({ stats }: { stats: DeskStats }) {
  const recent = stats.recent_submissions
  return (
    <Card className="overflow-hidden">
      <div className="flex items-baseline justify-between px-6 pb-3 pt-6">
        <h2 className="font-serif text-xl font-medium tracking-tight">Recent submissions</h2>
        <Link
          to="/desk/submissions"
          className="flex items-center gap-1 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          View queue <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {recent.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="The queue is quiet"
          description="When reporters submit stories for consideration, the most recent will appear here."
        />
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {recent.map((s, i) => (
            <motion.li
              key={s.id}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25 + i * 0.05, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <Link
                to={`/desk/submissions/${s.uuid || s.id}`}
                className="group flex items-center gap-5 px-6 py-4 transition-colors hover:bg-hover"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif text-[17px] font-medium leading-snug tracking-tight">
                    {s.story_title}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                    {s.outlet} <span className="px-1 text-border-strong">/</span> {s.country}
                    {s.assigned_to_name && (
                      <>
                        <span className="px-1 text-border-strong">/</span>
                        {s.assigned_to_name}
                      </>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <StatusBadge status={s.status} />
                  <span className="text-[11px] text-muted-foreground">{timeAgo(s.created_at)}</span>
                </div>
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export default function DeskOverview() {
  const { stats, statsLoading, statsError, refreshStats } = useDesk()
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <>
      <PageHeader
        eyebrow={today}
        title={
          <>
            {greeting()}, <span className="italic">editor</span>.
          </>
        }
        description={
          stats
            ? stats.submissions.open > 0
              ? `${stats.submissions.open} ${stats.submissions.open === 1 ? 'submission is' : 'submissions are'} waiting on the desk.`
              : 'Nothing is waiting on the desk right now.'
            : 'Here is where the desk stands.'
        }
      />

      {statsError && !stats ? (
        <Card>
          <ErrorState message={statsError} onRetry={refreshStats} />
        </Card>
      ) : statsLoading || !stats ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(16rem,1fr)]">
            <Skeleton className="h-96 rounded-xl" />
            <Skeleton className="h-96 rounded-xl" />
          </div>
        </div>
      ) : (
        <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            <StatCard
              label="New submissions"
              value={stats.submissions.by_status.new}
              hint={`${stats.submissions.new_last_7_days} received this week`}
              to="/desk/submissions?status=new"
            />
            <StatCard
              label="In review"
              value={stats.submissions.by_status.in_review}
              hint={`${stats.submissions.by_status.needs_info} awaiting information`}
              to="/desk/submissions?status=in_review"
            />
            <StatCard
              label="Accepted"
              value={stats.submissions.by_status.accepted}
              hint="Cleared for publication"
              to="/desk/submissions?status=accepted"
            />
            <StatCard
              label="Published stories"
              value={stats.stories.published}
              hint={`${stats.stories.draft} in draft`}
              to="/desk/stories"
            />
            <StatCard label="Subscribers" value={stats.newsletter_subscribers} hint="On the newsletter list" />
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(16rem,1fr)]">
            <motion.div variants={item} className="min-w-0">
              <RecentSubmissions stats={stats} />
            </motion.div>
            <div className="min-w-0 space-y-6">
              <motion.div variants={item}>
                <Pipeline stats={stats} />
              </motion.div>
              <motion.div variants={item}>
                <Attention stats={stats} />
              </motion.div>
            </div>
          </div>
        </motion.div>
      )}
    </>
  )
}
