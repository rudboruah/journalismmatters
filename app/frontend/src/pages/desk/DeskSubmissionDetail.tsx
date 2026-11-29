import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  FileSearch,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  Sparkles,
  Stamp,
} from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useDesk } from '@/components/desk/desk-context'
import { ErrorState } from '@/components/desk/EmptyState'
import { StatusBadge, StatusDot } from '@/components/desk/StatusBadge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useFetch } from '@/hooks/use-fetch'
import {
  api,
  CASE_TYPE_LABELS,
  CASE_TYPES,
  EDITORIAL_SEAL_ROLES,
  STATUS_LABELS,
  SUBMISSION_STATUSES,
  type AiAnalysis,
  type CaseType,
  type EditorialSealRole,
  type ResearchArtifact,
  type ResearchJob,
  type ResearchStage,
  type ResearchStatus,
  type Submission,
  type SubmissionNote,
  type SubmissionStatus,
  type VerificationCheck,
} from '@/lib/api'
import { cn, formatDateTime, hostname, initials, timeAgo } from '@/lib/utils'

const isAuditNote = (n: SubmissionNote) =>
  /^(Status changed from |Assigned to |Unassigned\.|Editor classified|Editor classification|Re-ran AI|Re-ran Stage 1|Re-ran research|Editorial verification sealed)/.test(
    n.body,
  )

const RESEARCH_STAGE_STEPS: { key: string; label: string }[] = [
  { key: 'link_dossier', label: 'Links' },
  { key: 'mentions', label: 'Mentions' },
  { key: 'briefing', label: 'Briefing' },
]

const ARTIFACT_KIND_LABEL: Record<ResearchArtifact['kind'], string> = {
  original_story: 'Original story',
  evidence: 'Evidence',
  mention: 'Mention',
  official: 'Official',
  video: 'Video',
  author: 'Author',
  other: 'Other',
}

const ARTIFACT_GROUP_ORDER: ResearchArtifact['kind'][] = [
  'original_story',
  'evidence',
  'official',
  'mention',
  'video',
  'author',
  'other',
]

function stageProgressLabel(status: ResearchStatus, stage: ResearchStage | undefined): string {
  if (status === 'idle') return 'Not started'
  if (status === 'failed') return 'Failed'
  if (status === 'ready' || stage === 'complete') return 'Ready'
  if (status === 'queued' || stage === 'queued') return 'Queued'
  if (stage === 'link_dossier') return 'Fetching story & evidence…'
  if (stage === 'mentions') return 'Finding mentions & follow-ups…'
  if (stage === 'briefing') return 'Writing research briefing…'
  if (status === 'running') return 'Working…'
  return 'Ready'
}

function stepState(
  stepKey: string,
  status: ResearchStatus,
  stage: ResearchStage | undefined,
  jobs: ResearchJob[],
): 'done' | 'active' | 'pending' | 'failed' {
  const job = [...jobs].reverse().find((j) => j.stage === stepKey)
  if (job?.status === 'failed') return 'failed'
  if (job?.status === 'ready') return 'done'
  if (job?.status === 'running') return 'active'
  if (status === 'ready' || stage === 'complete') return 'done'
  const order = RESEARCH_STAGE_STEPS.map((s) => s.key)
  const activeIdx = order.indexOf(String(stage))
  const stepIdx = order.indexOf(stepKey)
  if (status === 'running' && stepIdx === activeIdx) return 'active'
  if (activeIdx > stepIdx) return 'done'
  return 'pending'
}

function socialHref(value: string): string | null {
  const v = value.trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v)) return v
  if (v.startsWith('@')) return `https://x.com/${v.slice(1)}`
  if (/^[A-Za-z0-9_]{1,15}$/.test(v)) return `https://x.com/${v}`
  return `https://${v}`
}

function CaseBadge({ type }: { type: CaseType | null | undefined }) {
  if (!type) return null
  return (
    <Badge variant="outline" className="font-normal">
      {CASE_TYPE_LABELS[type]}
    </Badge>
  )
}

function Section({ label, children, delay = 0 }: { label: string; children: React.ReactNode; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      <p className="eyebrow mb-3">{label}</p>
      {children}
    </motion.section>
  )
}

function DetailSkeleton() {
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-12 w-4/5" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="mt-10 h-40 w-full" />
      </div>
      <Skeleton className="h-72 rounded-xl" />
    </div>
  )
}

function NoteItem({ note, own }: { note: SubmissionNote; own: boolean }) {
  if (isAuditNote(note)) {
    return (
      <motion.li
        layout
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex items-center gap-3 py-1 pl-1 text-[12px] text-muted-foreground"
      >
        <span className="relative flex size-8 items-center justify-center">
          <span className="size-1.5 rounded-full bg-border-strong" />
        </span>
        <span>
          <span className="font-medium text-foreground/80">{note.user_name}</span>: {note.body}
        </span>
        <span className="ml-auto shrink-0 text-[11px]" title={formatDateTime(note.created_at)}>
          {timeAgo(note.created_at)}
        </span>
      </motion.li>
    )
  }
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="flex gap-3"
    >
      <Avatar>
        <AvatarFallback className={own ? 'bg-primary text-primary-foreground' : undefined}>
          {initials(note.user_name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 rounded-lg border border-border bg-card px-4 py-3 shadow-paper">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[13px] font-medium">{note.user_name}</p>
          <p className="text-[11px] text-muted-foreground" title={formatDateTime(note.created_at)}>
            {timeAgo(note.created_at)}
          </p>
        </div>
        <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-foreground/90">{note.body}</p>
      </div>
    </motion.li>
  )
}

function SignalList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div>
      <p className="text-[12px] font-medium text-muted-foreground">{title}</p>
      {items.length === 0 ? (
        <p className="mt-1 text-[13px] text-muted-foreground/80">{empty}</p>
      ) : (
        <ul className="mt-1 list-disc space-y-1 pl-4 text-[13px] leading-snug">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ResearchPanel({
  status,
  stage,
  jobs,
  artifacts,
  canEdit,
  researching,
  onRerun,
}: {
  status: ResearchStatus
  stage?: ResearchStage
  jobs: ResearchJob[]
  artifacts: ResearchArtifact[]
  canEdit: boolean
  researching: boolean
  onRerun: () => void
}) {
  const pending = status === 'queued' || status === 'running' || researching
  const grouped = ARTIFACT_GROUP_ORDER.map((kind) => ({
    kind,
    items: artifacts.filter((a) => a.kind === kind),
  })).filter((g) => g.items.length > 0)

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow flex items-center gap-1.5">
            <FileSearch className="size-3.5" /> Research
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Links · mentions · briefing</p>
        </div>
        {canEdit && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={onRerun}
            className="shrink-0"
          >
            {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {pending ? 'Running…' : 'Re-run'}
          </Button>
        )}
      </div>

      <div className="mt-4 flex items-center gap-1.5" aria-label="Research stages">
        {RESEARCH_STAGE_STEPS.map((step, i) => {
          const state = stepState(step.key, status, stage, jobs)
          return (
            <div key={step.key} className="flex min-w-0 flex-1 items-center gap-1.5">
              <div className="min-w-0 flex-1">
                <div
                  className={cn(
                    'h-1 rounded-full transition-colors duration-500',
                    state === 'done' && 'bg-foreground/70',
                    state === 'active' && 'bg-foreground/40 animate-pulse',
                    state === 'failed' && 'bg-destructive/70',
                    state === 'pending' && 'bg-border',
                  )}
                />
                <p
                  className={cn(
                    'mt-1.5 truncate text-[10px] tracking-wide',
                    state === 'active' || state === 'done'
                      ? 'text-foreground/80'
                      : 'text-muted-foreground',
                  )}
                >
                  {step.label}
                </p>
              </div>
              {i < RESEARCH_STAGE_STEPS.length - 1 && (
                <span className="mb-4 size-1 shrink-0 rounded-full bg-border" aria-hidden />
              )}
            </div>
          )
        })}
      </div>

      <p className="mt-3 flex items-center gap-2 text-[12px] text-muted-foreground">
        {pending && <Loader2 className="size-3 animate-spin" />}
        {stageProgressLabel(status, stage)}
        {artifacts.length > 0 && !pending && (
          <span className="text-muted-foreground/80">· {artifacts.length} sources</span>
        )}
      </p>

      {pending && artifacts.length === 0 && (
        <p className="mt-3 text-[13px] text-muted-foreground">
          Preparing context for the desk — story links first, then mentions.
        </p>
      )}

      {grouped.length > 0 && (
        <div className="mt-4 space-y-4">
          {grouped.map((group) => (
            <div key={group.kind}>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {ARTIFACT_KIND_LABEL[group.kind]}
              </p>
              <ul className="space-y-2.5">
                {group.items.map((a) => {
                  const isBriefing = a.meta?.stage === 'briefing' || a.source_label === 'LLM briefing'
                  return (
                    <li
                      key={a.id}
                      className="rounded-md border border-border/80 bg-muted/20 px-3 py-2.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {a.status === 'failed' && <Badge variant="destructive">Failed</Badge>}
                        {a.source_label && (
                          <span className="text-[11px] text-muted-foreground">{a.source_label}</span>
                        )}
                      </div>
                      {a.url ? (
                        <a
                          href={a.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1.5 flex items-start gap-1.5 text-[13px] font-medium leading-snug text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                        >
                          <span className="min-w-0 flex-1">{a.title || a.url}</span>
                          <ExternalLink className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                        </a>
                      ) : (
                        <p className="mt-1.5 text-[13px] font-medium leading-snug">{a.title}</p>
                      )}
                      {a.excerpt && (
                        <p
                          className={cn(
                            'mt-1.5 text-[12px] leading-relaxed text-muted-foreground',
                            isBriefing && 'text-foreground/80',
                          )}
                        >
                          {a.excerpt}
                        </p>
                      )}
                      {a.published_label && (
                        <p className="mt-1 text-[11px] text-muted-foreground">{a.published_label}</p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      {!pending && artifacts.length === 0 && (
        <p className="mt-3 text-[13px] text-muted-foreground">No research yet. Re-run to build the dossier.</p>
      )}
    </Card>
  )
}

function AiPanel({
  submission,
  canEdit,
  analyzing,
  onReanalyze,
}: {
  submission: Submission
  canEdit: boolean
  analyzing: boolean
  onReanalyze: () => void
}) {
  const analysis = submission.ai_analysis as AiAnalysis | null
  const pending = submission.ai_status === 'pending' || analyzing

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow flex items-center gap-1.5">
            <Sparkles className="size-3.5" /> AI briefing
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Impact Documentation Protocol · refreshed after research when available
          </p>
        </div>
        {canEdit && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={onReanalyze}
            className="shrink-0"
          >
            {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {pending ? 'Running…' : 'Re-run'}
          </Button>
        )}
      </div>

      {pending && (
        <p className="mt-4 flex items-center gap-2 text-[13px] text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" /> Assessing bearing witness vs impact…
        </p>
      )}

      {!pending && analysis && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <CaseBadge type={analysis.case_type} />
            <span className="text-[12px] text-muted-foreground">
              Confidence {Math.round((analysis.confidence || 0) * 100)}%
            </span>
            {submission.ai_status === 'failed' && <Badge variant="destructive">Failed</Badge>}
            {submission.ai_status === 'skipped' && <Badge variant="outline">Skipped</Badge>}
          </div>
          {analysis.rationale && (
            <p className="text-[13px] leading-relaxed text-foreground/90">{analysis.rationale}</p>
          )}
          <div className="grid gap-3 sm:grid-cols-1">
            <SignalList
              title="Bearing-witness signals"
              items={analysis.bearing_witness_signals ?? []}
              empty="None flagged"
            />
            <SignalList title="Impact signals" items={analysis.impact_signals ?? []} empty="None flagged" />
            <SignalList
              title="Missing evidence"
              items={analysis.missing_evidence ?? []}
              empty="Nothing obvious missing"
            />
            <SignalList
              title="Questions for the editor"
              items={analysis.questions_for_editor ?? []}
              empty="No open questions"
            />
          </div>
          {(analysis.risk_flags?.length ?? 0) > 0 && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2">
              <p className="text-[11px] font-medium text-amber-900 dark:text-amber-200">Risk flags</p>
              <p className="mt-1 text-[12px] text-amber-900/80 dark:text-amber-100/80">
                {analysis.risk_flags.join(' · ')}
              </p>
            </div>
          )}
          {analysis.trust_signals?.notes && (
            <p className="text-[12px] text-muted-foreground">{analysis.trust_signals.notes}</p>
          )}
          {submission.ai_analyzed_at && (
            <p className="text-[11px] text-muted-foreground">Analysed {timeAgo(submission.ai_analyzed_at)}</p>
          )}
        </div>
      )}

      {!pending && !analysis && (
        <p className="mt-4 text-[13px] text-muted-foreground">No AI analysis yet.</p>
      )}
    </Card>
  )
}

export default function DeskSubmissionDetail() {
  const { id = '' } = useParams()
  const location = useLocation()
  const { user, permissions, refreshStats } = useDesk()
  const canEdit = permissions.can_edit_submissions
  const backSearch = (location.state as { search?: string } | null)?.search ?? ''

  const detail = useFetch((signal) => api.submission(id, signal), [id])
  const users = useFetch((signal) => api.users(signal), [])

  const [saving, setSaving] = useState<'status' | 'assignee' | 'case' | 'check' | null>(null)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const savedTimer = useRef<number | undefined>(undefined)
  const [analyzing, setAnalyzing] = useState(false)
  const [researching, setResearching] = useState(false)

  const [draft, setDraft] = useState('')
  const [posting, setPosting] = useState(false)
  const [noteError, setNoteError] = useState<string | null>(null)

  const [sealName, setSealName] = useState('')
  const [sealRole, setSealRole] = useState<EditorialSealRole | ''>('')
  const [sealNote, setSealNote] = useState('')
  const [sealing, setSealing] = useState(false)
  const [sealError, setSealError] = useState<string | null>(null)

  useEffect(() => () => window.clearTimeout(savedTimer.current), [])

  const submission: Submission | undefined = detail.data?.submission
  const notes = detail.data?.notes ?? []
  const researchArtifacts = detail.data?.research_artifacts ?? []
  const researchJobs = detail.data?.research_jobs ?? []
  const verificationChecks: VerificationCheck[] = detail.data?.verification_checks ?? []
  const sealRoles = detail.data?.editorial_seal_roles?.length
    ? detail.data.editorial_seal_roles
    : [...EDITORIAL_SEAL_ROLES]

  useEffect(() => {
    if (submission?.sealed_at) return
    if (user.name && !sealName) setSealName(user.name)
    if (user.editorial_title && !sealRole) {
      setSealRole(user.editorial_title as EditorialSealRole)
    }
    // Prefill once when the page loads for the current editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submission?.id, user.name, user.editorial_title])

  const reloadDetail = detail.reload
  // Poll while AI or research is in flight.
  useEffect(() => {
    if (!submission) return
    const researchBusy =
      submission.research_status === 'queued' || submission.research_status === 'running'
    if (submission.ai_status !== 'pending' && !researchBusy) return
    const t = window.setInterval(() => {
      reloadDetail()
    }, 2500)
    return () => window.clearInterval(t)
  }, [submission?.ai_status, submission?.research_status, submission?.id, reloadDetail])

  function flashSaved() {
    setSaved(true)
    window.clearTimeout(savedTimer.current)
    savedTimer.current = window.setTimeout(() => setSaved(false), 2200)
  }

  async function patch(
    kind: 'status' | 'assignee' | 'case' | 'check',
    body: {
      status?: SubmissionStatus
      assigned_to?: number | null
      editor_case_type?: CaseType | null
      verification_checklist?: Record<string, boolean>
    },
  ) {
    setSaving(kind)
    setSaveError(null)
    try {
      const next = await api.patchSubmission(id, body)
      detail.mutate(() => next)
      refreshStats()
      flashSaved()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save that change.')
    } finally {
      setSaving(null)
    }
  }

  async function reanalyze() {
    setAnalyzing(true)
    setSaveError(null)
    try {
      const next = await api.reanalyzeSubmission(id)
      detail.mutate(() => next)
      flashSaved()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'AI analysis failed.')
    } finally {
      setAnalyzing(false)
    }
  }

  async function rerunResearch() {
    setResearching(true)
    setSaveError(null)
    try {
      const next = await api.rerunResearch(id)
      detail.mutate(() => next)
      flashSaved()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Research failed.')
    } finally {
      setResearching(false)
    }
  }

  async function sealVerification(event?: FormEvent) {
    event?.preventDefault()
    if (!canEdit || sealing || !sealName.trim() || !sealRole || !sealNote.trim()) return
    setSealing(true)
    setSealError(null)
    try {
      const next = await api.sealSubmission(id, {
        seal_reviewer_name: sealName.trim(),
        seal_reviewer_role: sealRole,
        seal_auth_note: sealNote.trim(),
      })
      detail.mutate(() => next)
      refreshStats()
      flashSaved()
    } catch (err) {
      setSealError(err instanceof Error ? err.message : 'Could not seal verification.')
    } finally {
      setSealing(false)
    }
  }

  async function postNote(event?: FormEvent) {
    event?.preventDefault()
    const body = draft.trim()
    if (!body || posting) return
    setPosting(true)
    setNoteError(null)
    try {
      const { note } = await api.addNote(id, body)
      detail.mutate((cur) =>
        cur
          ? {
              ...cur,
              submission: { ...cur.submission, notes_count: cur.submission.notes_count + 1 },
              notes: [...cur.notes, note],
            }
          : cur,
      )
      setDraft('')
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Could not post that note.')
    } finally {
      setPosting(false)
    }
  }

  const back = (
    <Link
      to={`/desk/submissions${backSearch}`}
      className="mb-8 inline-flex items-center gap-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="size-3.5" /> All submissions
    </Link>
  )

  if (detail.error && !detail.data) {
    return (
      <>
        {back}
        <Card>
          <ErrorState
            message={detail.errorStatus === 404 ? 'That submission does not exist or was removed.' : detail.error}
            onRetry={detail.errorStatus === 404 ? undefined : detail.reload}
          />
        </Card>
      </>
    )
  }

  if (!submission) {
    return (
      <>
        {back}
        <DetailSkeleton />
      </>
    )
  }

  const assigneeValue = submission.assigned_to ? String(submission.assigned_to) : 'unassigned'
  const checklist = submission.verification_checklist ?? {}
  const aiHints = submission.ai_analysis?.editor_checklist_hints ?? {}
  const checkedCount = verificationChecks.filter((c) => checklist[c.key]).length
  const effectiveCase =
    submission.editor_case_type ?? submission.ai_analysis?.case_type ?? submission.claimed_case_type

  const authorLi = socialHref(submission.author_linkedin)
  const authorTw = socialHref(submission.author_twitter)
  const submitterLi = socialHref(submission.submitter_linkedin)
  const submitterTw = socialHref(submission.submitter_twitter)

  return (
    <>
      {back}

      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-12">
          <motion.header
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <p className="eyebrow">Submission No. {submission.id}</p>
              <StatusBadge status={submission.status} />
              <CaseBadge type={effectiveCase} />
              {submission.sealed_at && (
                <Badge className="gap-1 bg-[#B23A1E] text-white hover:bg-[#B23A1E]">
                  <Stamp className="size-3" /> Sealed
                </Badge>
              )}
              {submission.theme && <Badge variant="outline">{submission.theme}</Badge>}
            </div>
            <h1 className="font-serif text-[2.4rem] font-medium leading-[1.12] tracking-[-0.02em] sm:text-[2.9rem]">
              {submission.story_title}
            </h1>
            <p className="mt-4 text-[15px] text-muted-foreground">
              {submission.outlet}
              <span className="px-2 text-border-strong">/</span>
              {submission.country}
              {submission.published_label && (
                <>
                  <span className="px-2 text-border-strong">/</span>
                  {submission.published_label}
                </>
              )}
              <span className="px-2 text-border-strong">/</span>
              Received {timeAgo(submission.created_at)}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <a href={submission.story_url} target="_blank" rel="noopener noreferrer">
                  Read the original on {hostname(submission.story_url)}
                  <ArrowUpRight />
                </a>
              </Button>
            </div>
          </motion.header>

          <Section label="Classification" delay={0.05}>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-card px-4 py-3">
                <dt className="text-[11px] text-muted-foreground">Nominator claimed</dt>
                <dd className="mt-1 text-[14px] font-medium">
                  {CASE_TYPE_LABELS[submission.claimed_case_type ?? 'unclear']}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-card px-4 py-3">
                <dt className="text-[11px] text-muted-foreground">AI assessment</dt>
                <dd className="mt-1 text-[14px] font-medium">
                  {submission.ai_analysis
                    ? CASE_TYPE_LABELS[submission.ai_analysis.case_type]
                    : submission.ai_status === 'pending'
                      ? 'Pending…'
                      : '—'}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-card px-4 py-3">
                <dt className="text-[11px] text-muted-foreground">Editor decision</dt>
                <dd className="mt-1 text-[14px] font-medium">
                  {submission.editor_case_type
                    ? CASE_TYPE_LABELS[submission.editor_case_type]
                    : 'Not set yet'}
                </dd>
              </div>
            </dl>
          </Section>

          {(submission.witness_summary || submission.impact_summary) && (
            <Section label="Claims dossier" delay={0.08}>
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <p className="mb-2 text-[12px] font-medium uppercase tracking-wide text-muted-foreground">
                    Bearing witness
                  </p>
                  {submission.witness_summary ? (
                    <blockquote className="border-l-2 border-ink-800 pl-5">
                      <p className="whitespace-pre-wrap font-serif text-[1.15rem] leading-[1.55]">
                        {submission.witness_summary}
                      </p>
                    </blockquote>
                  ) : (
                    <p className="text-[13px] text-muted-foreground">Not provided</p>
                  )}
                </div>
                <div>
                  <p className="mb-2 text-[12px] font-medium uppercase tracking-wide text-muted-foreground">
                    What changed
                  </p>
                  {submission.impact_summary ? (
                    <blockquote className="border-l-2 border-ink-800 pl-5">
                      <p className="whitespace-pre-wrap font-serif text-[1.15rem] leading-[1.55]">
                        {submission.impact_summary}
                      </p>
                    </blockquote>
                  ) : (
                    <p className="text-[13px] text-muted-foreground">Not provided</p>
                  )}
                </div>
              </div>
            </Section>
          )}

          {(submission.evidence_urls?.length ?? 0) > 0 && (
            <Section label="Evidence links" delay={0.1}>
              <ul className="space-y-2">
                {submission.evidence_urls.map((url) => (
                  <li key={url}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 break-all text-[14px] underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                    >
                      {url}
                      <ExternalLink className="size-3.5 shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {submission.notes && (
            <Section label="Note from the nominator" delay={0.12}>
              <p className="max-w-2xl whitespace-pre-wrap text-[14px] leading-relaxed text-foreground/85">
                {submission.notes}
              </p>
            </Section>
          )}

          <Section label="People & provenance" delay={0.14}>
            <dl className="grid grid-cols-1 gap-x-10 gap-y-5 border-y border-border py-6 sm:grid-cols-2">
              {[
                ['Author / byline', submission.author_name || 'Not specified'],
                ['Outlet', submission.outlet],
                ['Country', submission.country],
                ['Theme', submission.theme || 'Not specified'],
                ['Published', submission.published_label || 'Not specified'],
                ['Received', formatDateTime(submission.created_at)],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-[12px] text-muted-foreground">{k}</dt>
                  <dd className="mt-1 break-words text-[14px]">{v}</dd>
                </div>
              ))}
            </dl>
            {(authorLi || authorTw) && (
              <div className="mt-4 flex flex-wrap gap-3">
                {authorLi && (
                  <a
                    href={authorLi}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] underline decoration-border-strong underline-offset-4"
                  >
                    Author LinkedIn
                  </a>
                )}
                {authorTw && (
                  <a
                    href={authorTw}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] underline decoration-border-strong underline-offset-4"
                  >
                    Author X / Twitter
                  </a>
                )}
              </div>
            )}
          </Section>

          <Section
            label={`Verification checklist (${checkedCount}/${verificationChecks.length || 8})`}
            delay={0.16}
          >
            <p className="mb-4 max-w-2xl text-[13px] text-muted-foreground">
              Human-in-the-loop review. AI hints are suggestions only; tick a box when you have personally verified it.
            </p>
            <ul className="space-y-3">
              {verificationChecks.map((check) => {
                const checked = Boolean(checklist[check.key])
                const hint = aiHints[check.key]
                return (
                  <li
                    key={check.key}
                    className={cn(
                      'rounded-lg border px-4 py-3 transition-colors',
                      checked ? 'border-green-700/30 bg-green-700/5' : 'border-border bg-card',
                    )}
                  >
                    <label className="flex cursor-pointer gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!canEdit || saving === 'check'}
                        onChange={(e) =>
                          void patch('check', {
                            verification_checklist: { [check.key]: e.target.checked },
                          })
                        }
                        className="mt-1 size-4 shrink-0 accent-foreground"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-medium">{check.label}</span>
                        <span className="mt-0.5 block text-[12px] text-muted-foreground">{check.hint}</span>
                        {hint && (
                          <span className="mt-1.5 block text-[12px] text-foreground/70">
                            <span className="font-medium">AI hint:</span> {hint}
                          </span>
                        )}
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
            {!canEdit && (
              <p className="mt-3 text-[12px] text-muted-foreground">
                Contributors can read the checklist; editors and admins can mark items complete.
              </p>
            )}
          </Section>

          <Section label="Editorial verification seal" delay={0.18}>
            {submission.sealed_at ? (
              <div className="relative overflow-hidden rounded-xl border-2 border-ink-800/80 bg-[#fbfaf8] p-6 shadow-paper">
                <div className="pointer-events-none absolute -right-6 -top-6 size-36 rounded-full border-[6px] border-[#B23A1E]/25" />
                <div className="pointer-events-none absolute -right-2 top-2 flex size-28 rotate-12 flex-col items-center justify-center rounded-full border-[3px] border-[#B23A1E] text-center text-[#B23A1E]">
                  <Stamp className="mb-0.5 size-5" />
                  <span className="text-[9px] font-bold uppercase tracking-[0.14em]">Verified</span>
                  <span className="text-[8px] font-semibold uppercase tracking-wider">Seal</span>
                </div>
                <p className="eyebrow text-[#B23A1E]">Official seal</p>
                <h3 className="mt-2 font-serif text-[1.45rem] font-medium tracking-tight">
                  Editorial verification approved
                </h3>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      Editorial Reviewer Name
                    </dt>
                    <dd className="mt-1 text-[15px] font-medium">{submission.seal_reviewer_name}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Editorial Role</dt>
                    <dd className="mt-1 text-[15px] font-medium">{submission.seal_reviewer_role}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      Human Authentication Note
                    </dt>
                    <dd className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-foreground/90">
                      {submission.seal_auth_note}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Sealed</dt>
                    <dd className="mt-1 text-[13px]">{formatDateTime(submission.sealed_at)}</dd>
                  </div>
                  {submission.sealed_by_name && (
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Desk account</dt>
                      <dd className="mt-1 text-[13px]">{submission.sealed_by_name}</dd>
                    </div>
                  )}
                </dl>
              </div>
            ) : (
              <form
                onSubmit={sealVerification}
                className="rounded-xl border border-border-strong bg-card p-5 shadow-paper sm:p-6"
              >
                <div className="flex items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-[#B23A1E]/40 text-[#B23A1E]">
                    <Stamp className="size-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-[1.25rem] font-medium tracking-tight">
                      Approve and Seal Editorial Verification
                    </h3>
                    <p className="mt-1 max-w-2xl text-[13px] text-muted-foreground">
                      Affix the official desk seal after human review. This records who authenticated the case and
                      moves the submission to Accepted.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-1">
                    <Label htmlFor="seal-name">Editorial Reviewer Name</Label>
                    <Input
                      id="seal-name"
                      value={sealName}
                      onChange={(e) => setSealName(e.target.value)}
                      disabled={!canEdit || sealing}
                      required
                      maxLength={200}
                      placeholder="Full name"
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-1">
                    <Label htmlFor="seal-role">Editorial Role</Label>
                    <Select
                      value={sealRole || undefined}
                      disabled={!canEdit || sealing}
                      onValueChange={(v) => setSealRole(v as EditorialSealRole)}
                    >
                      <SelectTrigger id="seal-role">
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        {sealRoles.map((role) => (
                          <SelectItem key={role} value={role}>
                            {role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="seal-note">Human Authentication Note</Label>
                    <Textarea
                      id="seal-note"
                      value={sealNote}
                      onChange={(e) => setSealNote(e.target.value)}
                      disabled={!canEdit || sealing}
                      required
                      rows={4}
                      maxLength={5000}
                      placeholder="Confirm what you personally verified, and any residual caveats."
                    />
                  </div>
                </div>

                {sealError && (
                  <p
                    role="alert"
                    className="mt-4 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-[12px] text-destructive"
                  >
                    {sealError}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button
                    type="submit"
                    disabled={
                      !canEdit || sealing || !sealName.trim() || !sealRole || !sealNote.trim()
                    }
                  >
                    {sealing ? <Loader2 className="animate-spin" /> : <Stamp />}
                    Approve and Seal Editorial Verification
                  </Button>
                  {!canEdit && (
                    <p className="text-[12px] text-muted-foreground">
                      Only editors and admins can seal verification.
                    </p>
                  )}
                </div>
              </form>
            )}
          </Section>

          <Section label={`Desk notes${notes.length ? ` (${notes.length})` : ''}`} delay={0.2}>
            {notes.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border-strong px-5 py-6 text-center text-[13px] text-muted-foreground">
                No notes yet. Leave the first one for whoever reads this next.
              </p>
            ) : (
              <ul className="space-y-3">
                <AnimatePresence initial={false}>
                  {notes.map((n) => (
                    <NoteItem key={n.id} note={n} own={n.user_id === user.id} />
                  ))}
                </AnimatePresence>
              </ul>
            )}

            <form onSubmit={postNote} className="mt-6 flex gap-3">
              <Avatar>
                <AvatarFallback className="bg-primary text-primary-foreground">{initials(user.name)}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <Label htmlFor="note" className="sr-only">
                  Add a note
                </Label>
                <Textarea
                  id="note"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') void postNote()
                  }}
                  placeholder="Add a note for the desk"
                  rows={3}
                  maxLength={5000}
                />
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-[11px] text-muted-foreground">
                    {noteError ? (
                      <span className="text-destructive">{noteError}</span>
                    ) : (
                      'Press Cmd or Ctrl and Enter to post'
                    )}
                  </p>
                  <Button type="submit" size="sm" disabled={!draft.trim() || posting}>
                    {posting ? <Loader2 className="animate-spin" /> : <Send />}
                    Post note
                  </Button>
                </div>
              </div>
            </form>
          </Section>
        </div>

        <motion.aside
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-4 lg:sticky lg:top-8"
        >
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Review</p>
              <AnimatePresence mode="wait">
                {saving ? (
                  <motion.span
                    key="saving"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-1.5 text-[11px] text-muted-foreground"
                  >
                    <Loader2 className="size-3 animate-spin" /> Saving
                  </motion.span>
                ) : saved ? (
                  <motion.span
                    key="saved"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-1.5 text-[11px] text-green-700"
                  >
                    <Check className="size-3" /> Saved
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </div>

            <div className="mt-4 space-y-4">
              {!canEdit && (
                <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground">
                  Contributors can read and leave notes. Status, classification, and checklist are limited to editors
                  and admins.
                </p>
              )}

              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  value={submission.status}
                  disabled={!canEdit || saving !== null}
                  onValueChange={(v) => void patch('status', { status: v as SubmissionStatus })}
                >
                  <SelectTrigger id="status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUBMISSION_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        <span className="flex items-center gap-2">
                          <StatusDot />
                          {STATUS_LABELS[s]}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="case-type">Editor case type</Label>
                <Select
                  value={submission.editor_case_type ?? 'unset'}
                  disabled={!canEdit || saving !== null}
                  onValueChange={(v) =>
                    void patch('case', {
                      editor_case_type: v === 'unset' ? null : (v as CaseType),
                    })
                  }
                >
                  <SelectTrigger id="case-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unset">Not set yet</SelectItem>
                    {CASE_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {CASE_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="assignee">Assigned to</Label>
                <Select
                  value={assigneeValue}
                  disabled={!canEdit || saving !== null}
                  onValueChange={(v) =>
                    void patch('assignee', { assigned_to: v === 'unassigned' ? null : Number(v) })
                  }
                >
                  <SelectTrigger id="assignee">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {users.data?.users.map((u) => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {u.name}
                      </SelectItem>
                    ))}
                    {submission.assigned_to &&
                      !users.data?.users.some((u) => u.id === submission.assigned_to) &&
                      submission.assigned_to_name && (
                        <SelectItem value={String(submission.assigned_to)}>
                          {submission.assigned_to_name}
                        </SelectItem>
                      )}
                  </SelectContent>
                </Select>
                {canEdit && submission.assigned_to !== user.id && (
                  <button
                    type="button"
                    disabled={saving !== null}
                    onClick={() => void patch('assignee', { assigned_to: user.id })}
                    className="text-[12px] text-muted-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-foreground disabled:opacity-50"
                  >
                    Assign to me
                  </button>
                )}
              </div>
            </div>

            {saveError && (
              <p
                role="alert"
                className="mt-4 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-[12px] text-destructive"
              >
                {saveError}
              </p>
            )}
          </Card>

          <AiPanel
            submission={submission}
            canEdit={canEdit}
            analyzing={analyzing}
            onReanalyze={() => void reanalyze()}
          />

          <ResearchPanel
            status={submission.research_status ?? 'idle'}
            stage={submission.research_stage}
            jobs={researchJobs}
            artifacts={researchArtifacts}
            canEdit={canEdit}
            researching={researching}
            onRerun={() => void rerunResearch()}
          />

          <Card className="p-5">
            <p className="eyebrow">Submitted by</p>
            <div className="mt-4 flex items-center gap-3">
              <Avatar className="size-10">
                <AvatarFallback>{initials(submission.submitter_name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-medium">{submission.submitter_name}</p>
                {(submission.submitter_role || submission.relationship_to_story) && (
                  <p className="truncate text-[12px] text-muted-foreground">
                    {[submission.submitter_role, submission.relationship_to_story?.replace(/_/g, ' ')]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
            </div>
            <Separator className="my-4" />
            <a
              href={`mailto:${submission.submitter_email}`}
              className="flex items-center gap-2 break-all text-[13px] text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
            >
              <Mail className="size-3.5 shrink-0 text-muted-foreground" />
              {submission.submitter_email}
            </a>
            {(submitterLi || submitterTw) && (
              <div className="mt-3 flex flex-wrap gap-3">
                {submitterLi && (
                  <a
                    href={submitterLi}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[12px] underline decoration-border-strong underline-offset-4"
                  >
                    LinkedIn
                  </a>
                )}
                {submitterTw && (
                  <a
                    href={submitterTw}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[12px] underline decoration-border-strong underline-offset-4"
                  >
                    X / Twitter
                  </a>
                )}
              </div>
            )}
          </Card>
        </motion.aside>
      </div>
    </>
  )
}
