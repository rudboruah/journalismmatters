import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  ImagePlus,
  Loader2,
  MapPin,
  Newspaper,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useDesk } from '@/components/desk/desk-context'
import { fileToStoryImageDataUrl } from '@/lib/avatar'
import { EmptyState, ErrorState } from '@/components/desk/EmptyState'
import { PageHeader } from '@/components/desk/PageHeader'
import { StoryStatusBadge } from '@/components/desk/StatusBadge'
import StoryImage from '@/components/site/StoryImage'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDebounced } from '@/hooks/use-debounced'
import { useFetch } from '@/hooks/use-fetch'
import { api, type StoryDetail, type StoryStatus, type StorySummary } from '@/lib/api'
import { cn, timeAgo } from '@/lib/utils'

type StatusFilter = 'all' | StoryStatus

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

/** Merge the fields a PATCH response shares with the list shape. */
function toSummary(s: StorySummary | StoryDetail): StorySummary {
  return {
    id: s.id,
    slug: s.slug,
    title: s.title,
    lede: s.lede,
    theme: s.theme,
    country: s.country,
    region: s.region,
    year_label: s.year_label,
    outlet: s.outlet,
    outlet_type: s.outlet_type,
    impact_type: s.impact_type,
    impact_summary: s.impact_summary,
    hero_image: s.hero_image,
    hero_alt: s.hero_alt,
    featured: s.featured,
    status: s.status,
    active: s.active,
    lat: s.lat,
    lng: s.lng,
    updated_at: s.updated_at,
  }
}

export default function DeskStories() {
  const { stats, refreshStats, permissions } = useDesk()
  const canEditStoryImages = permissions.can_edit_story_images
  const [params, setParams] = useSearchParams()

  const filter = (params.get('status') as StatusFilter | null) ?? 'all'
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

  const [busyId, setBusyId] = useState<number | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [viewing, setViewing] = useState<StorySummary | null>(null)
  const [confirming, setConfirming] = useState<
    { story: StorySummary; next: StoryStatus } | { story: StorySummary; action: 'delete' } | null
  >(null)

  const list = useFetch(
    (signal) =>
      api.stories(
        {
          status: filter === 'all' ? undefined : filter,
          q: paramQ || undefined,
          page,
          limit: PAGE_SIZE,
        },
        signal,
      ),
    [filter, paramQ, page],
  )

  const stories = list.data?.stories
  const total = list.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const safePage = Math.min(page, pages)
  const from = total === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const to = Math.min(safePage * PAGE_SIZE, total)
  const counts = stats?.stories
  const filtered = filter !== 'all' || paramQ !== ''

  useEffect(() => {
    if (list.data && page > pages) update({ page: String(pages) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.data, page, pages])

  function replaceStory(next: StorySummary) {
    list.mutate((cur) =>
      cur
        ? {
            ...cur,
            stories: cur.stories
              .map((s) => (s.id === next.id ? next : s))
              // Keep the list honest when a status filter is active.
              .filter((s) => filter === 'all' || s.status === filter),
          }
        : cur,
    )
    setViewing((cur) => (cur && cur.id === next.id ? next : cur))
  }

  function removeStory(id: number) {
    list.mutate((cur) =>
      cur
        ? {
            ...cur,
            total: Math.max(0, cur.total - 1),
            stories: cur.stories.filter((s) => s.id !== id),
          }
        : cur,
    )
    setViewing((cur) => (cur && cur.id === id ? null : cur))
  }

  async function patchStory(story: StorySummary, patch: { status?: StoryStatus; featured?: boolean }) {
    setBusyId(story.id)
    setActionError(null)
    try {
      const { story: updated } = await api.patchStory(story.id, patch)
      replaceStory(toSummary(updated))
      refreshStats()
      return true
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update that story.')
      return false
    } finally {
      setBusyId(null)
    }
  }

  async function deactivateStory(story: StorySummary) {
    setBusyId(story.id)
    setActionError(null)
    try {
      await api.deleteStory(story.id)
      removeStory(story.id)
      refreshStats()
      return true
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete that story.')
      return false
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Library"
        title="Stories"
        description="Everything on the public site, and the drafts waiting behind it."
      />

      <Tabs value={filter} onValueChange={(v) => update({ status: v })}>
        <TabsList aria-label="Filter by status">
          {(
            [
              ['all', 'All', counts?.total],
              ['published', 'Published', counts?.published],
              ['draft', 'Drafts', counts?.draft],
            ] as const
          ).map(([value, label, count]) => (
            <TabsTrigger key={value} value={value}>
              {label}
              {count != null && <span className="text-[11px] font-normal tabular-nums text-muted-foreground">{count}</span>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder="Search title, outlet, country"
            aria-label="Search stories"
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
          {list.data
            ? total === 0
              ? '0 stories'
              : `Showing ${from}–${to} of ${total}`
            : '\u00a0'}
        </p>
      </div>

      <AnimatePresence>
        {actionError && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-4 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-[13px] text-destructive"
          >
            {actionError}
          </motion.p>
        )}
      </AnimatePresence>

      <Card className={cn('mt-5 overflow-hidden transition-opacity', list.loading && stories && 'opacity-60')}>
        {list.error && !stories ? (
          <ErrorState message={list.error} onRetry={list.reload} />
        ) : !stories ? (
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-6 px-6 py-5">
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/5" />
                  <Skeleton className="h-3 w-2/5" />
                </div>
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            ))}
          </div>
        ) : stories.length === 0 ? (
          <EmptyState
            icon={Newspaper}
            title={filtered ? 'No stories match' : 'No stories yet'}
            description={
              filtered
                ? 'Try another status or a different search term.'
                : 'Stories you accept and publish will be managed here.'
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
          <ul className="divide-y divide-border">
            {stories.map((story, i) => {
              const busy = busyId === story.id
              return (
                <motion.li
                  key={story.id}
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 10) * 0.03, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="group flex flex-col gap-4 px-6 py-5 transition-colors hover:bg-hover sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setViewing(story)}
                        className="line-clamp-2 min-w-0 text-left font-serif text-[18px] font-medium leading-snug tracking-tight hover:underline hover:decoration-border-strong hover:underline-offset-4"
                      >
                        {story.title}
                      </button>
                      {story.featured && (
                        <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-500" aria-label="Featured" />
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-muted-foreground">
                      <Badge variant="outline">{story.theme}</Badge>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" strokeWidth={1.6} />
                        {story.country}
                      </span>
                      {story.outlet && <span>{story.outlet}</span>}
                      <span className="text-muted-foreground/70">Updated {timeAgo(story.updated_at)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <StoryStatusBadge status={story.status} />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={story.featured ? 'Remove from featured' : 'Mark as featured'}
                      aria-pressed={story.featured}
                      title={story.featured ? 'Remove from featured' : 'Mark as featured'}
                      disabled={busy}
                      onClick={() => void patchStory(story, { featured: !story.featured })}
                    >
                      {busy ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <Star className={cn(story.featured && 'fill-amber-400 text-amber-500')} />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="View story"
                      title="View story"
                      disabled={busy}
                      onClick={() => setViewing(story)}
                    >
                      <Eye />
                    </Button>
                    <Button
                      variant={story.status === 'published' ? 'secondary' : 'default'}
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        setConfirming({ story, next: story.status === 'published' ? 'draft' : 'published' })
                      }
                    >
                      {story.status === 'published' ? 'Unpublish' : 'Publish'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete story"
                      title="Delete story"
                      disabled={busy}
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => setConfirming({ story, action: 'delete' })}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </motion.li>
              )
            })}
          </ul>
        )}
      </Card>

      {list.data && total > 0 && (
        <nav
          aria-label="Stories pagination"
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

      <StoryViewSheet
        story={viewing}
        busy={viewing ? busyId === viewing.id : false}
        canEditImage={canEditStoryImages}
        onClose={() => setViewing(null)}
        onToggleFeatured={(s) => void patchStory(s, { featured: !s.featured })}
        onChangeStatus={(s) => setConfirming({ story: s, next: s.status === 'published' ? 'draft' : 'published' })}
        onUpdateImage={async (s, dataUrl) => {
          setBusyId(s.id)
          setActionError(null)
          try {
            const { story: updated } = await api.patchStory(s.id, { hero_image_data_url: dataUrl })
            replaceStory(toSummary(updated))
            refreshStats()
          } catch (err) {
            setActionError(err instanceof Error ? err.message : 'Could not update the story image.')
            throw err
          } finally {
            setBusyId(null)
          }
        }}
      />

      <Dialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <DialogContent className="max-w-md">
          {confirming && 'action' in confirming && confirming.action === 'delete' ? (
            <>
              <DialogHeader>
                <DialogTitle>Delete this story?</DialogTitle>
                <DialogDescription>
                  It will be deactivated and removed from the public site. Linked nominations can draft and publish
                  again.
                </DialogDescription>
              </DialogHeader>
              <p className="rounded-lg border border-border bg-background px-4 py-3 font-serif text-[17px] leading-snug">
                {confirming.story.title}
              </p>
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfirming(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  disabled={busyId === confirming.story.id}
                  onClick={async () => {
                    const ok = await deactivateStory(confirming.story)
                    if (ok) setConfirming(null)
                  }}
                >
                  {busyId === confirming.story.id && <Loader2 className="animate-spin" />}
                  Delete story
                </Button>
              </DialogFooter>
            </>
          ) : confirming && 'next' in confirming ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {confirming.next === 'published' ? 'Publish this story?' : 'Move this story to drafts?'}
                </DialogTitle>
                <DialogDescription>
                  {confirming.next === 'published'
                    ? 'It will appear on the public site straight away.'
                    : 'It will be removed from the public site until it is published again.'}
                </DialogDescription>
              </DialogHeader>
              <p className="rounded-lg border border-border bg-background px-4 py-3 font-serif text-[17px] leading-snug">
                {confirming.story.title}
              </p>
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfirming(null)}>
                  Cancel
                </Button>
                <Button
                  variant={confirming.next === 'published' ? 'accent' : 'default'}
                  disabled={busyId === confirming.story.id}
                  onClick={async () => {
                    const ok = await patchStory(confirming.story, { status: confirming.next })
                    if (ok) setConfirming(null)
                  }}
                >
                  {busyId === confirming.story.id && <Loader2 className="animate-spin" />}
                  {confirming.next === 'published' ? 'Publish story' : 'Move to drafts'}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}

interface StoryViewSheetProps {
  story: StorySummary | null
  busy: boolean
  canEditImage?: boolean
  onClose: () => void
  onToggleFeatured: (story: StorySummary) => void
  onChangeStatus: (story: StorySummary) => void
  onUpdateImage?: (story: StorySummary, dataUrl: string) => Promise<void>
}

function StoryViewSheet({
  story,
  busy,
  canEditImage = false,
  onClose,
  onToggleFeatured,
  onChangeStatus,
  onUpdateImage,
}: StoryViewSheetProps) {
  const [detail, setDetail] = useState<StoryDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const id = story?.id

  useEffect(() => {
    if (id === undefined) return
    const controller = new AbortController()
    setDetail(null)
    setImageError(null)
    setLoading(true)
    api
      .story(id, controller.signal)
      .then((res) => setDetail(res.story))
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [id])

  async function onPickImage(file: File | null) {
    if (!file || !story || !onUpdateImage) return
    setImageError(null)
    try {
      const dataUrl = await fileToStoryImageDataUrl(file)
      await onUpdateImage(story, dataUrl)
      const res = await api.story(story.id)
      setDetail(res.story)
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Could not update image')
    }
  }

  return (
    <Sheet open={story !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="sm:max-w-xl">
        {story && (
          <>
            <SheetHeader>
              <div className="mb-1 flex flex-wrap items-center gap-2.5">
                <StoryStatusBadge status={story.status} />
                {story.featured && (
                  <Badge variant="outline" className="gap-1">
                    <Star className="size-3 fill-amber-400 text-amber-500" /> Featured
                  </Badge>
                )}
              </div>
              <SheetTitle>{story.title}</SheetTitle>
              <SheetDescription>
                {story.theme}
                <span className="px-1.5 text-border-strong">/</span>
                {story.country}
                {story.year_label && (
                  <>
                    <span className="px-1.5 text-border-strong">/</span>
                    {story.year_label}
                  </>
                )}
              </SheetDescription>
            </SheetHeader>

            <SheetBody className="space-y-5">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  void onPickImage(e.target.files?.[0] ?? null)
                  e.target.value = ''
                }}
              />
              <figure className="overflow-hidden rounded-lg border border-border">
                {canEditImage ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    className="group relative block w-full text-left outline-none transition-opacity disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring/30"
                    aria-label="Change hero image"
                    title="Click to change image"
                  >
                    <StoryImage
                      src={detail?.hero_image ?? story.hero_image}
                      alt={detail?.hero_alt ?? story.hero_alt ?? story.title}
                      fallbackKey={story.slug || story.id}
                      className="rounded-none"
                    />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink-950/0 transition-colors group-hover:bg-ink-950/35">
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-card/95 px-2.5 py-1.5 text-[12px] font-medium text-foreground opacity-0 shadow-paper transition-opacity group-hover:opacity-100">
                        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />}
                        Change image
                      </span>
                    </span>
                  </button>
                ) : (
                  <StoryImage
                    src={detail?.hero_image ?? story.hero_image}
                    alt={detail?.hero_alt ?? story.hero_alt ?? story.title}
                    fallbackKey={story.slug || story.id}
                    className="rounded-none"
                  />
                )}
                {(detail?.hero_caption || detail?.hero_alt || story.hero_alt) && (
                  <figcaption className="border-t border-border bg-background/60 px-3 py-2 text-[12px] text-muted-foreground">
                    {detail?.hero_caption || detail?.hero_alt || story.hero_alt}
                  </figcaption>
                )}
              </figure>
              {imageError && (
                <p role="alert" className="text-[12px] text-destructive">
                  {imageError}
                </p>
              )}

              {story.lede && (
                <p className="font-serif text-[1.15rem] leading-relaxed text-foreground/90">{story.lede}</p>
              )}

              {story.impact_summary && (
                <div>
                  <p className="eyebrow mb-2">Impact</p>
                  <p className="text-[14px] leading-relaxed text-foreground/85">{story.impact_summary}</p>
                </div>
              )}

              <Separator />

              {loading && !detail ? (
                <div className="grid grid-cols-2 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-9" />
                  ))}
                </div>
              ) : detail ? (
                <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
                  {detail.facts
                    .filter((f) => f.value)
                    .map((f) => (
                      <div key={f.label}>
                        <dt className="text-[12px] text-muted-foreground">{f.label}</dt>
                        <dd className="mt-0.5 text-[13px]">{f.value}</dd>
                      </div>
                    ))}
                  {detail.byline && (
                    <div>
                      <dt className="text-[12px] text-muted-foreground">Byline</dt>
                      <dd className="mt-0.5 text-[13px]">{detail.byline}</dd>
                    </div>
                  )}
                </dl>
              ) : null}
            </SheetBody>

            <div className="flex flex-col gap-3 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <a
                href={`/stories/${story.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground underline decoration-border-strong underline-offset-4 hover:text-foreground"
              >
                /stories/{story.slug}
                <ArrowUpRight className="size-3" />
              </a>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button variant="outline" disabled={busy} onClick={() => onToggleFeatured(story)}>
                  {busy ? <Loader2 className="animate-spin" /> : <Star />}
                  {story.featured ? 'Remove from featured' : 'Mark as featured'}
                </Button>
                <Button
                  variant={story.status === 'published' ? 'secondary' : 'default'}
                  disabled={busy}
                  onClick={() => onChangeStatus(story)}
                >
                  {story.status === 'published' ? 'Unpublish' : 'Publish'}
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
