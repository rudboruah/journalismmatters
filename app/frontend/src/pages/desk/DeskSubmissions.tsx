import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Inbox, MessageSquare, Search, X } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useDesk } from '@/components/desk/desk-context'
import { EmptyState, ErrorState } from '@/components/desk/EmptyState'
import { PageHeader } from '@/components/desk/PageHeader'
import { StatusBadge } from '@/components/desk/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDebounced } from '@/hooks/use-debounced'
import { useFetch } from '@/hooks/use-fetch'
import { api, CASE_TYPE_LABELS, STATUS_LABELS, SUBMISSION_STATUSES, type Submission } from '@/lib/api'
import { cn, formatDate, timeAgo } from '@/lib/utils'

const PAGE_SIZE = 10

function pageNumbers(current: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
  const pages: (number | 'ellipsis')[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(totalPages - 1, current + 1)
  if (start > 2) pages.push('ellipsis')
  for (let i = start; i <= end; i++) pages.push(i)
  if (end < totalPages - 1) pages.push('ellipsis')
  pages.push(totalPages)
  return pages
}

function Row({ submission, index, search }: { submission: Submission; index: number; search: string }) {
  const navigate = useNavigate()
  const href = `/desk/submissions/${submission.uuid || submission.id}`
  const open = () => navigate(href, { state: { search } })
  return (
    <motion.tr
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 10) * 0.03, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      onClick={open}
      className="group cursor-pointer border-b border-border transition-colors last:border-b-0 hover:bg-hover"
    >
      <td className="max-w-0 py-4 pl-6 pr-4">
        <Link
          to={href}
          state={{ search }}
          onClick={(e) => e.stopPropagation()}
          className="line-clamp-2 font-serif text-[17px] font-medium leading-snug tracking-tight outline-offset-4 group-hover:underline group-hover:decoration-border-strong group-hover:underline-offset-4"
        >
          {submission.story_title}
        </Link>
        <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
          {submission.outlet}
          <span className="px-1.5 text-border-strong">/</span>
          {submission.country}
          {submission.theme && (
            <>
              <span className="px-1.5 text-border-strong">/</span>
              {submission.theme}
            </>
          )}
          {(submission.editor_case_type ||
            submission.ai_analysis?.case_type ||
            submission.claimed_case_type) && (
            <>
              <span className="px-1.5 text-border-strong">/</span>
              {
                CASE_TYPE_LABELS[
                  submission.editor_case_type ??
                    submission.ai_analysis?.case_type ??
                    submission.claimed_case_type ??
                    'unclear'
                ]
              }
            </>
          )}
        </p>
      </td>
      <td className="hidden max-w-0 px-4 py-4 lg:table-cell">
        <p className="truncate text-[13px]">{submission.submitter_name}</p>
        <p className="truncate text-[12px] text-muted-foreground">{submission.submitter_role || submission.submitter_email}</p>
      </td>
      <td className="px-4 py-4">
        <StatusBadge status={submission.status} />
      </td>
      <td className="hidden px-4 py-4 text-[13px] md:table-cell">
        {submission.assigned_to_name ?? <span className="text-muted-foreground/70">Unassigned</span>}
      </td>
      <td className="hidden whitespace-nowrap px-4 py-4 text-right sm:table-cell">
        <p className="text-[13px]" title={formatDate(submission.created_at)}>
          {timeAgo(submission.created_at)}
        </p>
        {submission.notes_count > 0 && (
          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <MessageSquare className="size-3" strokeWidth={1.6} />
            {submission.notes_count}
          </p>
        )}
      </td>
      <td className="w-10 py-4 pr-5 text-muted-foreground/0 transition-colors group-hover:text-muted-foreground">
        <ChevronRight className="size-4" />
      </td>
    </motion.tr>
  )
}

export default function DeskSubmissions() {
  const { stats } = useDesk()
  const location = useLocation()
  const [params, setParams] = useSearchParams()

  const status = params.get('status') ?? 'all'
  const assignedTo = params.get('assigned_to') ?? 'all'
  const paramQ = params.get('q') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)

  const [qInput, setQInput] = useState(paramQ)
  const debouncedQ = useDebounced(qInput, 300)

  function update(next: Record<string, string | null>) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(next)) {
          if (v === null || v === '' || v === 'all') p.delete(k)
          else p.set(k, v)
        }
        if (!('page' in next)) p.delete('page')
        return p
      },
      { replace: true },
    )
  }

  useEffect(() => {
    if (debouncedQ !== paramQ) update({ q: debouncedQ })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ])

  useEffect(() => {
    setQInput(paramQ)
  }, [paramQ])

  const users = useFetch((signal) => api.users(signal), [])
  const list = useFetch(
    (signal) =>
      api.submissions(
        {
          status: status === 'all' ? undefined : status,
          q: paramQ || undefined,
          assigned_to: assignedTo === 'all' ? undefined : assignedTo,
          page,
          limit: PAGE_SIZE,
        },
        signal,
      ),
    [status, paramQ, assignedTo, page],
  )

  const data = list.data
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const safePage = Math.min(page, pages)
  const from = total === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const to = Math.min(safePage * PAGE_SIZE, total)
  const filtered = status !== 'all' || paramQ !== '' || assignedTo !== 'all'

  useEffect(() => {
    if (data && page > pages) update({ page: String(pages) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, page, pages])

  const countFor = (s: string): number | null => {
    if (!stats) return null
    return s === 'all' ? stats.submissions.total : stats.submissions.by_status[s as keyof typeof stats.submissions.by_status]
  }

  return (
    <>
      <PageHeader
        eyebrow="Queue"
        title="Submissions"
        description="Stories sent in by reporters and newsrooms, waiting for a careful read."
      />

      <Tabs value={status} onValueChange={(v) => update({ status: v })}>
        <TabsList aria-label="Filter by status">
          {['all', ...SUBMISSION_STATUSES].map((s) => {
            const count = countFor(s)
            return (
              <TabsTrigger key={s} value={s}>
                {s === 'all' ? 'All' : STATUS_LABELS[s as keyof typeof STATUS_LABELS]}
                {count != null && (
                  <span className="text-[11px] font-normal tabular-nums text-muted-foreground">{count}</span>
                )}
              </TabsTrigger>
            )
          })}
        </TabsList>
      </Tabs>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder="Search title, outlet, submitter, country"
            aria-label="Search submissions"
            className="pl-9 pr-9"
          />
          {qInput && (
            <button
              type="button"
              onClick={() => setQInput('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <Select value={assignedTo} onValueChange={(v) => update({ assigned_to: v })}>
          <SelectTrigger className="sm:w-52" aria-label="Filter by assignee">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Everyone</SelectItem>
            <SelectItem value="me">Assigned to me</SelectItem>
            <SelectItem value="unassigned">Unassigned</SelectItem>
            {users.data && users.data.users.length > 0 && <SelectSeparator />}
            {users.data?.users.map((u) => (
              <SelectItem key={u.id} value={String(u.id)}>
                {u.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <AnimatePresence>
          {filtered && (
            <motion.div initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }}>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setQInput('')
                  setParams({}, { replace: true })
                }}
              >
                Clear filters
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        <p className="text-[12px] text-muted-foreground sm:ml-auto tabular-nums">
          {data
            ? total === 0
              ? '0 submissions'
              : `Showing ${from}–${to} of ${total}`
            : '\u00a0'}
        </p>
      </div>

      <Card className={cn('mt-5 overflow-hidden transition-opacity', list.loading && data && 'opacity-60')}>
        {list.error && !data ? (
          <ErrorState message={list.error} onRetry={list.reload} />
        ) : !data ? (
          <div className="divide-y divide-border">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-6 px-6 py-5">
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={filtered ? 'Nothing matches those filters' : 'No submissions yet'}
            description={
              filtered
                ? 'Try a different status, assignee or search term.'
                : 'Submitted stories will arrive in this queue as soon as they are sent.'
            }
            action={
              filtered ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQInput('')
                    setParams({}, { replace: true })
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <table className="w-full table-fixed text-left">
            <thead>
              <tr className="border-b border-border">
                <th className="py-3 pl-6 pr-4 text-left"><span className="eyebrow">Story</span></th>
                <th className="hidden px-4 py-3 lg:table-cell lg:w-48"><span className="eyebrow">Submitter</span></th>
                <th className="w-32 px-4 py-3"><span className="eyebrow">Status</span></th>
                <th className="hidden w-36 px-4 py-3 md:table-cell"><span className="eyebrow">Assigned</span></th>
                <th className="hidden w-28 px-4 py-3 text-right sm:table-cell"><span className="eyebrow">Received</span></th>
                <th className="w-10 pr-5" />
              </tr>
            </thead>
            <tbody>
              {data.items.map((s, i) => (
                <Row key={s.id} submission={s} index={i} search={location.search} />
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {data && total > 0 && (
        <nav
          aria-label="Submissions pagination"
          className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-[12px] text-muted-foreground tabular-nums">
            Page {safePage} of {pages}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => update({ page: String(safePage - 1) })}
              aria-label="Previous page"
            >
              <ChevronLeft /> Previous
            </Button>
            {pages > 1 &&
              pageNumbers(safePage, pages).map((n, i) =>
                n === 'ellipsis' ? (
                  <span
                    key={`e-${i}`}
                    className="px-1.5 text-[12px] text-muted-foreground"
                    aria-hidden
                  >
                    …
                  </span>
                ) : (
                  <Button
                    key={n}
                    variant={n === safePage ? 'default' : 'outline'}
                    size="sm"
                    className="min-w-8 px-2 tabular-nums"
                    aria-label={`Page ${n}`}
                    aria-current={n === safePage ? 'page' : undefined}
                    onClick={() => update({ page: String(n) })}
                  >
                    {n}
                  </Button>
                ),
              )}
            <Button
              variant="outline"
              size="sm"
              disabled={safePage >= pages}
              onClick={() => update({ page: String(safePage + 1) })}
              aria-label="Next page"
            >
              Next <ChevronRight />
            </Button>
          </div>
        </nav>
      )}
    </>
  )
}
