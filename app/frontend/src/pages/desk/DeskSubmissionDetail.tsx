import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  Bot,
  Brain,
  Check,
  CircleHelp,
  Download,
  Eye,
  ExternalLink,
  FileSearch,
  Globe,
  Info,
  Layers,
  Loader2,
  Mail,
  Newspaper,
  Pencil,
  Scale,
  Send,
  Stamp,
  TriangleAlert,
  UserRound,
} from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { CountryFlag } from '@/components/desk/CountryFlag'
import { useDesk } from '@/components/desk/desk-context'
import { ErrorState } from '@/components/desk/EmptyState'
import { StatusBadge, StatusDot } from '@/components/desk/StatusBadge'
import { DistillationPeel } from '@/components/desk/DistillationPeel'

const DistillationSheet = lazy(() => import('@/components/desk/DistillationSheet'))
import { StoryDraftSheet } from '@/components/desk/StoryDraftSheet'
import { SubmissionEditSheet } from '@/components/desk/SubmissionEditSheet'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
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
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useFetch } from '@/hooks/use-fetch'
import { downloadIntelligenceBriefPdf } from '@/lib/intelligence-brief-pdf'
import {
  api,
  CASE_TYPE_LABELS,
  CASE_TYPES,
  EDITORIAL_SEAL_ROLES,
  STATUS_LABELS,
  SUBMISSION_STATUSES,
  type AiAnalysis,
  type CaseType,
  type SubmissionContentPatch,
  type EditorialSealRole,
  type ResearchArtifact,
  type ResearchJob,
  type ResearchStage,
  type DueDiligenceAnalysis,
  type ResearchStatus,
  type StoryDetail,
  type StoryPatch,
  type StoryStatus,
  type Submission,
  type SubmissionDetail,
  type SubmissionNote,
  type SubmissionStatus,
  type VerificationCheck,
} from '@/lib/api'
import { placeholderForKey } from '@/lib/placeholders'
import { cn, formatDateTime, hostname, initials, timeAgo } from '@/lib/utils'

const isAuditNote = (n: SubmissionNote) =>
  /^(Status changed from |Assigned to |Unassigned\.|Editor classified|Editor classification|Admin revised |Re-ran AI|Re-ran Stage 1|Re-ran research|Editorial verification sealed|AI drafted public story|Public story #)/.test(
    n.body,
  )

const RESEARCH_STAGE_STEPS: { key: string; label: string }[] = [
  { key: 'link_dossier', label: 'Links' },
  { key: 'mentions', label: 'Mentions' },
  { key: 'due_diligence', label: 'People' },
  { key: 'distillation', label: 'Distill' },
  { key: 'briefing', label: 'Briefing' },
]

const ARTIFACT_KIND_ICON: Record<ResearchArtifact['kind'], typeof FileSearch> = {
  original_story: Eye,
  evidence: Scale,
  mention: FileSearch,
  official: Stamp,
  video: Eye,
  author: UserRound,
  other: CircleHelp,
}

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
  if (status === 'idle') return 'Idle'
  if (status === 'failed') return 'Failed'
  if (status === 'ready' || stage === 'complete') return 'Ready'
  if (status === 'queued' || stage === 'queued') return 'Queued'
  if (stage === 'link_dossier') return 'Fetching links…'
  if (stage === 'mentions') return 'Finding mentions…'
  if (stage === 'due_diligence') return 'Checking author & nominator…'
  if (stage === 'distillation') return 'Peeling the article…'
  if (stage === 'briefing') return 'Writing briefing…'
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

function IconTip({
  label,
  children,
  side = 'bottom',
}: {
  label: ReactNode
  children: ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  )
}

function CaseBadge({ type }: { type: CaseType | null | undefined }) {
  if (!type) return null
  return (
    <Badge variant="outline" className="font-normal">
      {CASE_TYPE_LABELS[type]}
    </Badge>
  )
}

/** Happy-path approval track; needs_info / rejected branch the middle.
 *  Colours mirror StatusBadge / badge variants, toned darker for the paper UI. */
const APPROVAL_COLORS: Record<SubmissionStatus, string> = {
  new: 'bg-amber-800/80',
  in_review: 'bg-blue-900/75',
  needs_info: 'bg-orange-800/80',
  accepted: 'bg-green-900/75',
  rejected: 'bg-ink-500',
}

function approvalTrack(status: SubmissionStatus): {
  steps: SubmissionStatus[]
  currentIndex: number
} {
  if (status === 'rejected') {
    return { steps: ['new', 'in_review', 'rejected'], currentIndex: 2 }
  }
  if (status === 'needs_info') {
    return { steps: ['new', 'needs_info', 'accepted'], currentIndex: 1 }
  }
  const steps: SubmissionStatus[] = ['new', 'in_review', 'accepted']
  return { steps, currentIndex: Math.max(0, steps.indexOf(status)) }
}

function ApprovalProgress({ status }: { status: SubmissionStatus }) {
  const { steps, currentIndex } = approvalTrack(status)

  return (
    <div className="mt-5" role="group" aria-label={`Approval progress: ${STATUS_LABELS[status]}`}>
      <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        {steps.map((step, i) => {
          const state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'pending'
          return (
            <IconTip key={`${step}-${i}`} label={STATUS_LABELS[step]} side="top">
              <div
                className={cn(
                  'h-full min-w-0 flex-1 rounded-full transition-[background-color,opacity,transform] duration-300',
                  state === 'pending' && 'bg-border-strong/55',
                  state === 'done' && APPROVAL_COLORS[step],
                  state === 'current' && cn(APPROVAL_COLORS[step], 'opacity-100 scale-y-[1.35]'),
                  state === 'done' && 'opacity-85',
                )}
                aria-current={state === 'current' ? 'step' : undefined}
              />
            </IconTip>
          )
        })}
      </div>
      <div className="mt-1.5 flex gap-0.5">
        {steps.map((step, i) => {
          const state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'pending'
          return (
            <p
              key={`label-${step}-${i}`}
              className={cn(
                'min-w-0 flex-1 truncate text-center text-[10px] tracking-wide',
                state === 'pending' && 'text-muted-foreground/45',
                state === 'done' && 'text-muted-foreground',
                state === 'current' && 'font-medium text-foreground/80',
              )}
            >
              {STATUS_LABELS[step]}
            </p>
          )
        })}
      </div>
    </div>
  )
}

function Section({ label, children, delay = 0 }: { label: string; children: ReactNode; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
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

function AnalysisAccordionItem({
  value,
  title,
  count,
  children,
}: {
  value: string
  title: string
  count?: number
  children: ReactNode
}) {
  return (
    <AccordionItem value={value} className="border-border px-0">
      <AccordionTrigger className="py-3 text-[13px] hover:no-underline">
        <span className="inline-flex items-center gap-2">
          {title}
          {typeof count === 'number' && (
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
              {count}
            </span>
          )}
        </span>
      </AccordionTrigger>
      <AccordionContent>{children}</AccordionContent>
    </AccordionItem>
  )
}

function SignalListItems({
  items,
  empty,
  tone = 'default',
}: {
  items: string[]
  empty: string
  tone?: 'default' | 'warn'
}) {
  if (items.length === 0) {
    return <p className="text-[12px] text-muted-foreground">{empty}</p>
  }
  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li
          key={item}
          className={cn(
            'rounded-md border px-2.5 py-1.5 text-[12px] leading-snug',
            tone === 'warn'
              ? 'border-amber-500/30 bg-amber-500/5 text-amber-950 dark:text-amber-100'
              : 'border-border/80 bg-muted/20 text-foreground/85',
          )}
        >
          {item}
        </li>
      ))}
    </ul>
  )
}

function diligenceAnalysis(artifact: ResearchArtifact): DueDiligenceAnalysis | null {
  const raw = artifact.meta?.analysis
  if (!raw || typeof raw !== 'object') return null
  return raw as DueDiligenceAnalysis
}

function DiligenceSignalGroup({
  label,
  items,
  tone = 'default',
}: {
  label: string
  items: string[]
  tone?: 'default' | 'warn' | 'ask'
}) {
  if (items.length === 0) return null
  return (
    <div
      className={cn(
        'border-l pl-3',
        tone === 'warn' && 'border-amber-600/40',
        tone === 'ask' && 'border-foreground/25',
        tone === 'default' && 'border-border-strong',
      )}
    >
      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <ul className="mt-2 space-y-2">
        {items.map((item) => (
          <li
            key={item}
            className={cn(
              'text-[12.5px] leading-[1.45]',
              tone === 'warn' && 'text-amber-950 dark:text-amber-100',
              tone === 'ask' && 'text-foreground/80',
              tone === 'default' && 'text-foreground/85',
            )}
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

function DiligenceCard({ artifact }: { artifact: ResearchArtifact }) {
  const analysis = diligenceAnalysis(artifact)
  const platform = String(artifact.meta?.platform || analysis?.platform || '')
  const conf = analysis?.identity_confidence
  const risks = analysis?.conflict_or_risk_flags ?? []
  const credibility = analysis?.credibility_signals ?? []
  const followUps = analysis?.follow_up_questions ?? []
  const alignment = analysis?.alignment_with_story ?? analysis?.relationship_plausibility ?? []
  const platformLabel = platform
    ? platform === 'x'
      ? 'X'
      : platform.charAt(0).toUpperCase() + platform.slice(1)
    : 'Profile'

  return (
    <li className="border-b border-border/70 pb-5 last:border-b-0 last:pb-0">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <p className="text-[13px] font-medium tracking-tight text-foreground">
          {artifact.source_label || artifact.title}
        </p>
        <span className="text-[11px] text-muted-foreground">{platformLabel}</span>
        {typeof conf === 'number' && (
          <span className="text-[11px] tabular-nums text-muted-foreground">
            · Identity {Math.round(conf * 100)}%
          </span>
        )}
        {artifact.status === 'failed' && <Badge variant="destructive">Failed</Badge>}
        {artifact.url && (
          <a
            href={artifact.url}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            Open
            <ExternalLink className="size-3" />
          </a>
        )}
      </div>

      {(analysis?.summary || artifact.excerpt) && (
        <p className="mt-2.5 text-[13px] leading-relaxed text-foreground/90">
          {analysis?.summary || artifact.excerpt}
        </p>
      )}
      {(analysis?.current_affiliation || analysis?.headline_or_bio) && (
        <p className="mt-1.5 text-[12px] leading-snug text-muted-foreground">
          {[analysis?.current_affiliation, analysis?.headline_or_bio].filter(Boolean).join(' · ')}
        </p>
      )}

      {(credibility.length > 0 || alignment.length > 0 || risks.length > 0 || followUps.length > 0) && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <DiligenceSignalGroup label="Credibility" items={credibility} />
          <DiligenceSignalGroup
            label={analysis?.alignment_with_story ? 'Story alignment' : 'Relationship'}
            items={alignment}
          />
          <DiligenceSignalGroup label="Risks" items={risks} tone="warn" />
          <DiligenceSignalGroup label="Follow-ups" items={followUps} tone="ask" />
        </div>
      )}
    </li>
  )
}

function artifactImageUrl(artifact: ResearchArtifact): string | null {
  const raw = artifact.meta?.image_url
  return typeof raw === 'string' && /^https?:\/\//i.test(raw) ? raw : null
}

/** Prefer original story image, then any evidence/mention with an image. */
function pickArticleImage(artifacts: ResearchArtifact[]): { url: string; credit?: string } | null {
  const preferred = ['original_story', 'evidence', 'mention', 'official', 'other'] as const
  for (const kind of preferred) {
    for (const a of artifacts) {
      if (a.kind !== kind) continue
      const url = artifactImageUrl(a)
      if (url) return { url, credit: a.source_label || hostname(a.url) }
    }
  }
  return null
}

function IntelligencePanel({
  submission,
  status,
  stage,
  jobs,
  artifacts,
  canEdit,
  researching,
  analyzing,
  onRerunResearch,
  onReanalyze,
  onChallengeDistillation,
  challengingDistillation = false,
  onDownloadPdf,
  pdfBusy = false,
  onUpdated,
}: {
  submission: Submission
  status: ResearchStatus
  stage?: ResearchStage
  jobs: ResearchJob[]
  artifacts: ResearchArtifact[]
  canEdit: boolean
  researching: boolean
  analyzing: boolean
  onRerunResearch: () => void
  onReanalyze: () => void
  onChallengeDistillation: (note: string) => Promise<void>
  challengingDistillation?: boolean
  onDownloadPdf: () => void
  pdfBusy?: boolean
  onUpdated: (next: SubmissionDetail) => void
}) {
  const analysis = submission.ai_analysis as AiAnalysis | null
  const researchPending = status === 'queued' || status === 'running' || researching
  const aiPending = submission.ai_status === 'pending' || analyzing
  const pending = researchPending || aiPending
  const diligenceArtifacts = artifacts.filter((a) => a.meta?.stage === 'due_diligence')
  const authorDiligence = diligenceArtifacts.filter((a) => a.meta?.role === 'author')
  const nominatorDiligence = diligenceArtifacts.filter((a) => a.meta?.role === 'nominator')
  const distillationArtifacts = artifacts.filter((a) => a.meta?.stage === 'distillation')
  const sourceArtifacts = artifacts.filter(
    (a) => a.meta?.stage !== 'due_diligence' && a.meta?.stage !== 'distillation',
  )
  const grouped = ARTIFACT_GROUP_ORDER.map((kind) => ({
    kind,
    items: sourceArtifacts.filter((a) => a.kind === kind),
  })).filter((g) => g.items.length > 0)
  const failedFetches = sourceArtifacts.filter((a) => a.status === 'failed').length

  const witness = analysis?.bearing_witness_signals ?? []
  const impact = analysis?.impact_signals ?? []
  const missing = analysis?.missing_evidence ?? []
  const questions = analysis?.questions_for_editor ?? []
  const [emailOpen, setEmailOpen] = useState(false)
  const [emailTo, setEmailTo] = useState('')
  const [emailSubject, setEmailSubject] = useState('')
  const [emailBody, setEmailBody] = useState('')
  const [emailBusy, setEmailBusy] = useState<'draft' | 'send' | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [emailSent, setEmailSent] = useState<string | null>(null)

  async function openQuestionEmail() {
    setEmailOpen(true)
    setEmailError(null)
    setEmailSent(null)
    setEmailBusy('draft')
    try {
      const draft = await api.draftQuestionsEmail(submission.id)
      setEmailTo(draft.to)
      setEmailSubject(draft.subject)
      setEmailBody(draft.body)
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : 'Could not draft the email')
    } finally {
      setEmailBusy(null)
    }
  }

  async function sendQuestionEmail() {
    const to = emailTo.trim()
    const subject = emailSubject.trim()
    const body = emailBody.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || subject.length < 3 || body.length < 10) {
      setEmailError('Add a recipient, a subject, and a message.')
      return
    }
    setEmailError(null)
    setEmailBusy('send')
    try {
      const next = await api.sendQuestionsEmail(submission.id, { to, subject, body })
      onUpdated(next)
      setEmailSent(to)
      setEmailOpen(false)
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : 'Could not send the email')
    } finally {
      setEmailBusy(null)
    }
  }
  const risks = analysis?.risk_flags ?? []
  const openSections = [
    'assessment',
    'distillation',
    ...(authorDiligence.length ? ['author-diligence'] : []),
    ...(nominatorDiligence.length ? ['nominator-diligence'] : []),
    ...(witness.length ? ['witness'] : []),
    ...(impact.length ? ['impact'] : []),
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {canEdit && (
          <>
            <IconTip label="Research">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={onRerunResearch}
              >
                {researchPending ? <Loader2 className="animate-spin" /> : <FileSearch />}
                Research
              </Button>
            </IconTip>
            <IconTip label="AI brief">
              <Button type="button" size="sm" variant="outline" disabled={pending} onClick={onReanalyze}>
                {aiPending && !researchPending ? <Loader2 className="animate-spin" /> : <Bot />}
                AI brief
              </Button>
            </IconTip>
          </>
        )}
        <IconTip label="PDF">
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-8 shrink-0"
            onClick={onDownloadPdf}
            disabled={pdfBusy}
            aria-label="Download PDF"
          >
            {pdfBusy ? <Loader2 className="animate-spin" /> : <Download strokeWidth={1.75} />}
          </Button>
        </IconTip>
      </div>

      <div className="flex items-center gap-2" aria-label="Research stages">
        {RESEARCH_STAGE_STEPS.map((step, i) => {
          const state = stepState(step.key, status, stage, jobs)
          return (
            <div key={step.key} className="flex min-w-0 flex-1 items-center gap-1.5">
              <IconTip label={step.label}>
                <div className="min-w-0 flex-1 cursor-default">
                  <div
                    className={cn(
                      'h-1.5 rounded-full transition-colors duration-500',
                      state === 'done' && 'bg-foreground/70',
                      state === 'active' && 'animate-pulse bg-foreground/40',
                      state === 'failed' && 'bg-destructive/70',
                      state === 'pending' && 'bg-border',
                    )}
                  />
                  <p
                    className={cn(
                      'mt-1 truncate text-[10px]',
                      state === 'active' || state === 'done' ? 'text-foreground/80' : 'text-muted-foreground',
                    )}
                  >
                    {step.label}
                  </p>
                </div>
              </IconTip>
              {i < RESEARCH_STAGE_STEPS.length - 1 && (
                <span className="mb-4 size-1 shrink-0 rounded-full bg-border" aria-hidden />
              )}
            </div>
          )
        })}
      </div>

      {(pending || failedFetches > 0) && (
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
          {pending && (
            <span className="inline-flex items-center gap-1.5">
              <Loader2 className="size-3 animate-spin" />
              {stageProgressLabel(status, stage)}
            </span>
          )}
          {failedFetches > 0 && !pending && (
            <IconTip label="Blocked">
              <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-200">
                <TriangleAlert className="size-3.5" />
                {failedFetches} blocked
              </span>
            </IconTip>
          )}
          {artifacts.length > 0 && !pending && (
            <span className="text-muted-foreground/80">· {artifacts.length} sources</span>
          )}
        </div>
      )}

      {!pending && !analysis && (
        <p className="text-[12px] text-muted-foreground">
          {canEdit ? 'Run research to generate the analysis.' : 'No analysis yet.'}
        </p>
      )}

      {!pending && analysis && (
        <Accordion type="multiple" defaultValue={openSections} className="rounded-lg border border-border px-3">
          <AnalysisAccordionItem value="assessment" title="Assessment">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-muted-foreground">Case type</span>
                <CaseBadge type={analysis.case_type} />
                <span className="text-[11px] text-muted-foreground">
                  Confidence {Math.round((analysis.confidence || 0) * 100)}%
                </span>
                {submission.ai_status === 'failed' && <Badge variant="destructive">Failed</Badge>}
                {submission.ai_status === 'skipped' && <Badge variant="outline">Skipped</Badge>}
                {submission.ai_analyzed_at && (
                  <span className="ml-auto text-[10px] text-muted-foreground">
                    {timeAgo(submission.ai_analyzed_at)}
                  </span>
                )}
              </div>
              {analysis.rationale ? (
                <p className="text-[13px] leading-relaxed text-foreground/90">{analysis.rationale}</p>
              ) : (
                <p className="text-[12px] text-muted-foreground">No rationale returned.</p>
              )}
            </div>
          </AnalysisAccordionItem>

          <AnalysisAccordionItem value="distillation" title="Distillation" count={distillationArtifacts.length || undefined}>
            <DistillationPeel
              artifacts={distillationArtifacts}
              canEdit={canEdit}
              challenging={challengingDistillation}
              onChallenge={onChallengeDistillation}
            />
          </AnalysisAccordionItem>

          <AnalysisAccordionItem
            value="author-diligence"
            title="Author diligence"
            count={authorDiligence.length}
          >
            {authorDiligence.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">
                No author LinkedIn/X/website analysed yet. Add URLs and re-run Research.
              </p>
            ) : (
              <ul className="space-y-2">
                {authorDiligence.map((a) => (
                  <DiligenceCard key={a.id} artifact={a} />
                ))}
              </ul>
            )}
          </AnalysisAccordionItem>

          <AnalysisAccordionItem
            value="nominator-diligence"
            title="Nominator diligence"
            count={nominatorDiligence.length}
          >
            {nominatorDiligence.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">
                No nominator LinkedIn/X profiles analysed yet. Add URLs and re-run Research.
              </p>
            ) : (
              <ul className="space-y-2">
                {nominatorDiligence.map((a) => (
                  <DiligenceCard key={a.id} artifact={a} />
                ))}
              </ul>
            )}
          </AnalysisAccordionItem>

          <AnalysisAccordionItem value="witness" title="Bearing witness" count={witness.length}>
            <SignalListItems items={witness} empty="No bearing-witness signals flagged." />
          </AnalysisAccordionItem>

          <AnalysisAccordionItem value="impact" title="Impact signals" count={impact.length}>
            <SignalListItems items={impact} empty="No impact signals flagged." />
          </AnalysisAccordionItem>

          <AnalysisAccordionItem value="missing" title="Missing evidence" count={missing.length}>
            <SignalListItems items={missing} empty="Nothing obvious missing." />
          </AnalysisAccordionItem>

          <AnalysisAccordionItem value="questions" title="Questions for editors" count={questions.length}>
            <div className="space-y-3">
              <SignalListItems items={questions} empty="No open questions." />
              {canEdit && questions.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void openQuestionEmail()}
                  disabled={emailBusy === 'draft'}
                >
                  {emailBusy === 'draft' ? <Loader2 className="size-3.5 animate-spin" /> : <Mail className="size-3.5" />}
                  Draft email
                </Button>
              )}
              {emailSent && (
                <p className="text-[12px] text-muted-foreground">Sent to {emailSent}.</p>
              )}
            </div>
            <Dialog open={emailOpen} onOpenChange={setEmailOpen}>
              <DialogContent className="max-w-xl">
                <DialogHeader>
                  <DialogTitle>Draft email</DialogTitle>
                  <DialogDescription>
                    To the nominee, from the open questions. Edit it before sending.
                  </DialogDescription>
                </DialogHeader>
                {emailBusy === 'draft' ? (
                  <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" />
                    Drafting
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="question-email-to">To</Label>
                      <Input
                        id="question-email-to"
                        type="email"
                        value={emailTo}
                        onChange={(event) => setEmailTo(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="question-email-subject">Subject</Label>
                      <Input
                        id="question-email-subject"
                        value={emailSubject}
                        onChange={(event) => setEmailSubject(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="question-email-body">Message</Label>
                      <Textarea
                        id="question-email-body"
                        value={emailBody}
                        onChange={(event) => setEmailBody(event.target.value)}
                        className="min-h-52 text-[13px] leading-relaxed"
                      />
                    </div>
                  </div>
                )}
                {emailError && <p className="text-[12px] text-destructive">{emailError}</p>}
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setEmailOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={() => void sendQuestionEmail()}
                    disabled={emailBusy !== null}
                  >
                    {emailBusy === 'send' ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                    Send
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </AnalysisAccordionItem>

          <AnalysisAccordionItem value="risks" title="Risk flags" count={risks.length}>
            <SignalListItems items={risks} empty="No risk flags." tone="warn" />
          </AnalysisAccordionItem>

          {grouped.map((group) => {
            const KindIcon = ARTIFACT_KIND_ICON[group.kind]
            return (
              <AnalysisAccordionItem
                key={group.kind}
                value={`sources-${group.kind}`}
                title={ARTIFACT_KIND_LABEL[group.kind]}
                count={group.items.length}
              >
                <ul className="space-y-1.5">
                  {group.items.map((a) => {
                    const isBriefing = a.meta?.stage === 'briefing' || a.source_label === 'LLM briefing'
                    return (
                      <li key={a.id} className="rounded-md border border-border/70 bg-card px-2.5 py-2">
                        <div className="flex items-start gap-2">
                          {a.status === 'failed' ? (
                            <IconTip label="Failed">
                              <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
                            </IconTip>
                          ) : (
                            <KindIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                          )}
                          <div className="min-w-0 flex-1">
                            {a.url ? (
                              <a
                                href={a.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-start gap-1 text-[12px] font-medium leading-snug underline decoration-border-strong underline-offset-2 hover:decoration-foreground"
                              >
                                <span className="min-w-0 flex-1 truncate">{a.title || hostname(a.url)}</span>
                                <ExternalLink className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                              </a>
                            ) : (
                              <p className="text-[12px] font-medium leading-snug">{a.title}</p>
                            )}
                            {a.excerpt && (
                              <p
                                className={cn(
                                  'mt-1 line-clamp-3 text-[11px] leading-relaxed text-muted-foreground',
                                  isBriefing && 'line-clamp-none text-foreground/80',
                                )}
                              >
                                {a.excerpt}
                              </p>
                            )}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </AnalysisAccordionItem>
            )
          })}
        </Accordion>
      )}

      {!pending && !analysis && grouped.length > 0 && (
        <Accordion type="multiple" defaultValue={grouped.map((g) => `sources-${g.kind}`)} className="rounded-lg border border-border px-3">
          {grouped.map((group) => {
            const KindIcon = ARTIFACT_KIND_ICON[group.kind]
            return (
              <AnalysisAccordionItem
                key={group.kind}
                value={`sources-${group.kind}`}
                title={ARTIFACT_KIND_LABEL[group.kind]}
                count={group.items.length}
              >
                <ul className="space-y-1.5">
                  {group.items.map((a) => (
                    <li key={a.id} className="rounded-md border border-border/70 bg-card px-2.5 py-2">
                      <div className="flex items-start gap-2">
                        <KindIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                        <div className="min-w-0 flex-1">
                          {a.url ? (
                            <a
                              href={a.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-start gap-1 text-[12px] font-medium leading-snug underline decoration-border-strong underline-offset-2"
                            >
                              <span className="min-w-0 flex-1 truncate">{a.title || hostname(a.url)}</span>
                              <ExternalLink className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                            </a>
                          ) : (
                            <p className="text-[12px] font-medium">{a.title}</p>
                          )}
                          {a.excerpt && (
                            <p className="mt-1 line-clamp-3 text-[11px] text-muted-foreground">{a.excerpt}</p>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </AnalysisAccordionItem>
            )
          })}
        </Accordion>
      )}
    </div>
  )
}

export default function DeskSubmissionDetail() {
  const { id = '' } = useParams()
  const location = useLocation()
  const { user, permissions, refreshStats } = useDesk()
  const canEdit = permissions.can_edit_submissions
  const canRevise = permissions.can_revise_submissions
  const canDraftStory = permissions.can_edit_stories
  const canEditStoryImages = permissions.can_edit_story_images
  const backSearch = (location.state as { search?: string } | null)?.search ?? ''

  const detail = useFetch((signal) => api.submission(id, signal), [id])
  const users = useFetch((signal) => api.users(signal), [])

  const [saving, setSaving] = useState<'status' | 'assignee' | 'case' | 'check' | null>(null)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const savedTimer = useRef<number | undefined>(undefined)
  const [analyzing, setAnalyzing] = useState(false)
  const [researching, setResearching] = useState(false)
  const [challengingDistillation, setChallengingDistillation] = useState(false)
  const [intelOpen, setIntelOpen] = useState(false)
  const [distillOpen, setDistillOpen] = useState(false)
  const [distillMounted, setDistillMounted] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [revising, setRevising] = useState(false)
  const [reviseError, setReviseError] = useState<string | null>(null)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pdfError, setPdfError] = useState<string | null>(null)
  const [draftingStory, setDraftingStory] = useState(false)
  const [draftStoryError, setDraftStoryError] = useState<string | null>(null)
  const [storySheetOpen, setStorySheetOpen] = useState(false)
  const [draftStory, setDraftStory] = useState<StoryDetail | null>(null)
  const [storyBusy, setStoryBusy] = useState(false)
  const [storyError, setStoryError] = useState<string | null>(null)
  const [heroBroken, setHeroBroken] = useState(false)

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submission?.id, user.name, user.editorial_title])

  useEffect(() => {
    setHeroBroken(false)
  }, [submission?.id])

  const reloadDetail = detail.reload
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

  async function startDistillation() {
    if (!canEdit) return
    setDistillMounted(true)
    setDistillOpen(true)
    try {
      const next = await api.runDistillation(id)
      detail.mutate(() => next)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Distillation failed.')
    }
  }

  async function challengeDistillation(note: string) {
    setChallengingDistillation(true)
    try {
      const next = await api.challengeDistillation(id, note)
      detail.mutate(() => next)
      flashSaved()
    } finally {
      setChallengingDistillation(false)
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

  async function saveRevision(patch: SubmissionContentPatch) {
    if (!canRevise || revising) return
    setRevising(true)
    setReviseError(null)
    try {
      const next = await api.patchSubmission(id, patch)
      detail.mutate(() => next)
      setEditOpen(false)
      flashSaved()
    } catch (err) {
      setReviseError(err instanceof Error ? err.message : 'Could not save nomination edits.')
    } finally {
      setRevising(false)
    }
  }

  async function downloadBriefPdf() {
    if (!submission || pdfBusy) return
    setPdfBusy(true)
    setPdfError(null)
    try {
      await downloadIntelligenceBriefPdf(submission, researchArtifacts)
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Could not prepare the PDF.')
    } finally {
      setPdfBusy(false)
    }
  }

  const linkedStory = submission?.linked_story ?? null
  const hasLinkedStory = Boolean(linkedStory?.id || draftStory?.id)
  const storyPublishedFromSubmission = linkedStory?.status === 'published' || draftStory?.status === 'published'
  const canCreateDraft = submission?.status === 'accepted' && !hasLinkedStory

  useEffect(() => {
    if (!linkedStory?.id || draftStory?.id === linkedStory.id) return
    const controller = new AbortController()
    api
      .story(linkedStory.id, controller.signal)
      .then((res) => setDraftStory(res.story))
      .catch(() => undefined)
    return () => controller.abort()
  }, [linkedStory?.id, draftStory?.id])

  async function openLinkedStory() {
    if (!canDraftStory || draftingStory || !submission) return
    if (draftStory) {
      setStorySheetOpen(true)
      return
    }
    if (!linkedStory) return
    setDraftingStory(true)
    setDraftStoryError(null)
    try {
      const res = await api.story(linkedStory.id)
      setDraftStory(res.story)
      setStorySheetOpen(true)
    } catch (err) {
      setDraftStoryError(err instanceof Error ? err.message : 'Could not open the linked story.')
    } finally {
      setDraftingStory(false)
    }
  }

  async function draftPublicStory() {
    if (!canDraftStory || draftingStory || !submission) return
    if (hasLinkedStory) {
      await openLinkedStory()
      return
    }
    if (submission.status !== 'accepted') {
      setDraftStoryError('Accept this nomination before drafting a public story.')
      return
    }
    setDraftingStory(true)
    setDraftStoryError(null)
    setStoryError(null)
    try {
      const result = await api.draftStoryFromSubmission(id)
      detail.mutate((cur) =>
        cur
          ? {
              ...cur,
              submission: result.submission,
              notes: result.notes,
            }
          : cur,
      )
      refreshStats()
      setDraftStory(result.story)
      setStorySheetOpen(true)
    } catch (err) {
      setDraftStoryError(err instanceof Error ? err.message : 'Could not draft the public story.')
    } finally {
      setDraftingStory(false)
    }
  }

  async function saveDraftStory(patch: StoryPatch) {
    if (!draftStory || storyBusy) return
    setStoryBusy(true)
    setStoryError(null)
    try {
      const next = await api.patchStory(draftStory.id, patch)
      setDraftStory(next.story)
      detail.mutate((cur) =>
        cur
          ? {
              ...cur,
              submission: {
                ...cur.submission,
                draft_story_id: next.story.id,
                linked_story: {
                  id: next.story.id,
                  slug: next.story.slug,
                  title: next.story.title,
                  status: next.story.status,
                },
              },
            }
          : cur,
      )
      refreshStats()
    } catch (err) {
      setStoryError(err instanceof Error ? err.message : 'Could not save story edits.')
      throw err
    } finally {
      setStoryBusy(false)
    }
  }

  async function publishDraftStory(status: StoryStatus, patch?: StoryPatch) {
    if (!draftStory || storyBusy) return
    if (draftStory.status === 'published' || status === 'draft') {
      // Once published from the submission page, do not publish/unpublish again here.
      setStoryError('This story is already published. Delete it first to draft again, or manage status in Desk Stories.')
      return
    }
    setStoryBusy(true)
    setStoryError(null)
    try {
      const body: StoryPatch = { ...(patch || {}), status }
      const next = await api.patchStory(draftStory.id, body)
      setDraftStory(next.story)
      detail.mutate((cur) =>
        cur
          ? {
              ...cur,
              submission: {
                ...cur.submission,
                draft_story_id: next.story.id,
                linked_story: {
                  id: next.story.id,
                  slug: next.story.slug,
                  title: next.story.title,
                  status: next.story.status,
                },
              },
            }
          : cur,
      )
      refreshStats()
    } catch (err) {
      setStoryError(err instanceof Error ? err.message : 'Could not update story status.')
    } finally {
      setStoryBusy(false)
    }
  }

  async function deleteDraftStory() {
    if (!draftStory || storyBusy) return
    setStoryBusy(true)
    setStoryError(null)
    try {
      await api.deleteStory(draftStory.id)
      setDraftStory(null)
      setStorySheetOpen(false)
      detail.mutate((cur) =>
        cur
          ? {
              ...cur,
              submission: {
                ...cur.submission,
                draft_story_id: null,
                linked_story: null,
              },
            }
          : cur,
      )
      refreshStats()
      void detail.reload()
    } catch (err) {
      setStoryError(err instanceof Error ? err.message : 'Could not delete the story.')
    } finally {
      setStoryBusy(false)
    }
  }

  const backLink = (
    <Link
      to={`/desk/submissions${backSearch}`}
      className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="size-3.5" />
      Submissions
    </Link>
  )

  if (detail.error && !detail.data) {
    return (
      <TooltipProvider delayDuration={200}>
        <div className="mb-8">{backLink}</div>
        <Card>
          <ErrorState
            message={detail.errorStatus === 404 ? 'That submission does not exist or was removed.' : detail.error}
            onRetry={detail.errorStatus === 404 ? undefined : detail.reload}
          />
        </Card>
      </TooltipProvider>
    )
  }

  if (!submission) {
    return (
      <TooltipProvider delayDuration={200}>
        <div className="mb-8">{backLink}</div>
        <DetailSkeleton />
      </TooltipProvider>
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
  const authorWeb = socialHref(submission.author_website || '')
  const submitterLi = socialHref(submission.submitter_linkedin)
  const submitterTw = socialHref(submission.submitter_twitter)

  const researchBusy =
    researching ||
    submission.research_status === 'queued' ||
    submission.research_status === 'running'
  const aiBusy = analyzing || submission.ai_status === 'pending'
  const articleImage = pickArticleImage(researchArtifacts)
  const heroFallback = placeholderForKey(submission.id || submission.uuid || submission.story_title)
  const heroSrc = articleImage && !heroBroken ? articleImage.url : heroFallback
  const showHero = true
  const publicId = submission.uuid || String(submission.id)

  return (
    <TooltipProvider delayDuration={200}>
      <div className="mb-8 flex items-center gap-3">
        {backLink}
        <div className="ml-auto flex items-center gap-1">
          <AnimatePresence mode="wait">
            {saving ? (
              <motion.span
                key="saving"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"
              >
                <Loader2 className="size-3 animate-spin" />
                Saving
              </motion.span>
            ) : saved ? (
              <motion.span
                key="saved"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="inline-flex items-center gap-1 text-[11px] text-green-700"
              >
                <Check className="size-3" />
                Saved
              </motion.span>
            ) : null}
          </AnimatePresence>
          <IconTip label="Copy ID">
            <button
              type="button"
              className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Copy ID"
              onClick={() => {
                void navigator.clipboard?.writeText(publicId)
              }}
            >
              <Info className="size-3.5" />
            </button>
          </IconTip>
          {canDraftStory && hasLinkedStory && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 px-2.5 text-[12px]"
              disabled={draftingStory || (!draftStory && !linkedStory)}
              onClick={() => void openLinkedStory()}
            >
              {draftingStory ? <Loader2 className="size-3.5 animate-spin" /> : <Newspaper className="size-3.5" />}
              View story
            </Button>
          )}
          {canDraftStory && canCreateDraft && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 px-2.5 text-[12px]"
              disabled={draftingStory}
              title="Draft a public story from this accepted nomination"
              onClick={() => void draftPublicStory()}
            >
              {draftingStory ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Newspaper className="size-3.5" />
              )}
              Draft Story
            </Button>
          )}
        </div>
        {draftStoryError && (
          <p role="alert" className="mt-2 text-[12px] text-destructive">
            {draftStoryError}
          </p>
        )}
      </div>

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-10">
          <motion.header
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <StatusBadge status={submission.status} />
              <CaseBadge type={effectiveCase} />
              {submission.sealed_at && (
                <IconTip
                  label={
                    submission.sealed_by_name
                      ? `Sealed by ${submission.sealed_by_name}`
                      : 'Sealed'
                  }
                >
                  <Badge className="gap-1 bg-[#B23A1E] text-white hover:bg-[#B23A1E]">
                    <Stamp className="size-3" />
                    Sealed
                  </Badge>
                </IconTip>
              )}
              {submission.theme && <Badge variant="outline">{submission.theme}</Badge>}
              <IconTip label="Briefing">
                <button
                  type="button"
                  onClick={() => setIntelOpen(true)}
                  className={cn(
                    'icon-ripple inline-flex size-7 items-center justify-center rounded-full text-foreground transition-colors hover:text-ink-950',
                    (researchBusy || aiBusy) && '[&::before]:hidden [&::after]:hidden',
                  )}
                  aria-label="Briefing"
                >
                  {(researchBusy || aiBusy) ? (
                    <Loader2 className="relative z-10 size-3.5 animate-spin" />
                  ) : (
                    <Brain className="relative z-10 size-3.5" />
                  )}
                </button>
              </IconTip>
              <IconTip label="Distill">
                <button
                  type="button"
                  onClick={() => {
                    setDistillMounted(true)
                    setDistillOpen(true)
                    const hasPeel = researchArtifacts.some(
                      (artifact) => artifact.meta?.stage === 'distillation' && artifact.status === 'ready',
                    )
                    const busy =
                      submission.research_status === 'running' &&
                      submission.research_stage === 'distillation'
                    if (canEdit && !hasPeel && !busy) void startDistillation()
                  }}
                  className="icon-ripple inline-flex size-7 items-center justify-center rounded-full text-foreground transition-colors hover:text-ink-950"
                  aria-label="Distill"
                >
                  {submission.research_status === 'running' &&
                  submission.research_stage === 'distillation' ? (
                    <Loader2 className="relative z-10 size-3.5 animate-spin" />
                  ) : (
                    <Layers className="relative z-10 size-3.5" />
                  )}
                </button>
              </IconTip>
              {canRevise && (
                <IconTip label="Edit">
                  <button
                    type="button"
                    onClick={() => {
                      setReviseError(null)
                      setEditOpen(true)
                    }}
                    className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                    aria-label="Edit"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                </IconTip>
              )}
            </div>

            <h1 className="font-serif text-[2.1rem] font-medium leading-[1.15] tracking-[-0.02em] sm:text-[2.5rem]">
              {submission.story_title}
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-0 text-[14px] text-muted-foreground">
              {submission.outlet}
              <span className="px-2 text-border-strong">·</span>
              <span className="inline-flex items-center gap-1.5">
                <CountryFlag country={submission.country} title={submission.country} />
                {submission.country}
              </span>
              {submission.published_label && (
                <>
                  <span className="px-2 text-border-strong">·</span>
                  {submission.published_label}
                </>
              )}
              <span className="px-2 text-border-strong">·</span>
              <span className="inline-flex items-center gap-1">
                {timeAgo(submission.created_at)}
                <IconTip label="Open">
                  <a
                    href={submission.story_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex size-5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                    aria-label="Open"
                  >
                    <ExternalLink className="size-3.5" />
                  </a>
                </IconTip>
              </span>
            </p>

            <ApprovalProgress status={submission.status} />

            {showHero && (
              <motion.figure
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="mt-6 overflow-hidden rounded-xl border border-border bg-ink-900 shadow-paper"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden sm:aspect-[2.2/1]">
                  <img
                    src={heroSrc}
                    alt=""
                    className="size-full object-cover"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => {
                      if (heroSrc !== heroFallback) setHeroBroken(true)
                    }}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/55 via-transparent to-ink-950/10" />
                  <figcaption className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-3">
                    <span className="truncate rounded-md bg-ink-950/55 px-2 py-1 text-[11px] text-primary-foreground backdrop-blur-sm">
                      {articleImage && !heroBroken
                        ? articleImage.credit || 'Original article'
                        : 'Placeholder image'}
                    </span>
                    <a
                      href={submission.story_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pointer-events-auto inline-flex items-center gap-1 rounded-md bg-card/90 px-2 py-1 text-[11px] font-medium text-foreground shadow-paper backdrop-blur-sm hover:bg-card"
                    >
                      Source
                      <ExternalLink className="size-3" />
                    </a>
                  </figcaption>
                </div>
              </motion.figure>
            )}
          </motion.header>

          {(submission.witness_summary || submission.impact_summary) && (
            <Section label="Claims" delay={0.04}>
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <IconTip label="Witness">
                    <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                      <Eye className="size-3.5" /> Witness
                    </p>
                  </IconTip>
                  {submission.witness_summary ? (
                    <blockquote className="border-l-2 border-ink-800 pl-4">
                      <p className="whitespace-pre-wrap font-serif text-[1.05rem] leading-[1.55]">
                        {submission.witness_summary}
                      </p>
                    </blockquote>
                  ) : (
                    <p className="text-[12px] text-muted-foreground">—</p>
                  )}
                </div>
                <div>
                  <IconTip label="Impact">
                    <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                      <Scale className="size-3.5" /> Impact
                    </p>
                  </IconTip>
                  {submission.impact_summary ? (
                    <blockquote className="border-l-2 border-ink-800 pl-4">
                      <p className="whitespace-pre-wrap font-serif text-[1.05rem] leading-[1.55]">
                        {submission.impact_summary}
                      </p>
                    </blockquote>
                  ) : (
                    <p className="text-[12px] text-muted-foreground">—</p>
                  )}
                </div>
              </div>
            </Section>
          )}

          {(submission.evidence_urls?.length ?? 0) > 0 && (
            <Section label="Evidence" delay={0.08}>
              <ul className="flex flex-wrap gap-2">
                {submission.evidence_urls.map((url) => (
                  <li key={url}>
                    <IconTip label="Evidence">
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[12px] transition-colors hover:border-border-strong hover:bg-hover"
                      >
                        <ExternalLink className="size-3 text-muted-foreground" />
                        {hostname(url)}
                      </a>
                    </IconTip>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {submission.notes && (
            <Section label="Nominator note" delay={0.1}>
              <p className="max-w-2xl whitespace-pre-wrap text-[14px] leading-relaxed text-foreground/85">
                {submission.notes}
              </p>
            </Section>
          )}

          <Section label="People" delay={0.12}>
            <div className="flex flex-wrap gap-x-8 gap-y-4 border-y border-border py-4 text-[13px]">
              <div>
                <p className="text-[11px] text-muted-foreground">Author</p>
                <p className="mt-0.5 font-medium">{submission.author_name || '—'}</p>
                <div className="mt-1 flex gap-1">
                  {authorLi && (
                    <IconTip label="LinkedIn">
                      <a
                        href={authorLi}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-hover hover:text-foreground"
                        aria-label="LinkedIn"
                      >
                        <span className="text-[10px] font-bold tracking-tight">in</span>
                      </a>
                    </IconTip>
                  )}
                  {authorTw && (
                    <IconTip label="X">
                      <a
                        href={authorTw}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex size-7 items-center justify-center rounded-md text-[11px] font-semibold text-muted-foreground hover:bg-hover hover:text-foreground"
                        aria-label="X"
                      >
                        𝕏
                      </a>
                    </IconTip>
                  )}
                  {authorWeb && (
                    <IconTip label="Website">
                      <a
                        href={authorWeb}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-hover hover:text-foreground"
                        aria-label="Website"
                      >
                        <Globe className="size-3.5" />
                      </a>
                    </IconTip>
                  )}
                </div>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Outlet</p>
                <p className="mt-0.5 font-medium">{submission.outlet}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Country</p>
                <p className="mt-0.5 inline-flex items-center gap-1.5 font-medium">
                  <CountryFlag country={submission.country} title={submission.country} />
                  {submission.country}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Published</p>
                <p className="mt-0.5 font-medium">{submission.published_label || '—'}</p>
              </div>
            </div>
          </Section>

          <Section label={`Verify ${checkedCount}/${verificationChecks.length || 8}`} delay={0.14}>
            <ul className="space-y-2">
              {verificationChecks.map((check) => {
                const checked = Boolean(checklist[check.key])
                const hint = aiHints[check.key]
                return (
                  <li key={check.key}>
                    <label
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors',
                        checked ? 'border-green-700/30 bg-green-700/5' : 'border-border bg-card',
                        (!canEdit || saving === 'check') && 'cursor-default opacity-80',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!canEdit || saving === 'check'}
                        onChange={(e) =>
                          void patch('check', {
                            verification_checklist: { [check.key]: e.target.checked },
                          })
                        }
                        className="mt-0.5 size-4 shrink-0 accent-foreground"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[13px] font-medium">
                          {check.label}
                          <IconTip label="Info">
                            <button
                              type="button"
                              className="inline-flex text-muted-foreground hover:text-foreground"
                              aria-label="Info"
                              onClick={(e) => e.preventDefault()}
                            >
                              <CircleHelp className="size-3.5" />
                            </button>
                          </IconTip>
                          {hint && (
                            <IconTip label="AI">
                              <span className="inline-flex text-foreground/50">
                                <Brain className="size-3.5" />
                              </span>
                            </IconTip>
                          )}
                        </span>
                      </span>
                      {checked && <Check className="mt-0.5 size-3.5 shrink-0 text-green-700" />}
                    </label>
                  </li>
                )
              })}
            </ul>
          </Section>

          <Section label="Seal" delay={0.16}>
            {submission.sealed_at ? (
              <div className="relative overflow-hidden rounded-xl border-2 border-ink-800/80 bg-[#fbfaf8] p-5 shadow-paper">
                <div className="pointer-events-none absolute -right-2 top-2 flex size-24 rotate-12 flex-col items-center justify-center rounded-full border-[3px] border-[#B23A1E] text-center text-[#B23A1E]">
                  <Stamp className="mb-0.5 size-4" />
                  <span className="text-[8px] font-bold uppercase tracking-[0.14em]">Sealed</span>
                </div>
                <p className="font-serif text-[1.25rem] font-medium tracking-tight">Verified</p>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Reviewer</dt>
                    <dd className="mt-0.5 text-[14px] font-medium">{submission.seal_reviewer_name}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Role</dt>
                    <dd className="mt-0.5 text-[14px] font-medium">{submission.seal_reviewer_role}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[11px] text-muted-foreground">Note</dt>
                    <dd className="mt-0.5 whitespace-pre-wrap text-[13px] leading-relaxed text-foreground/90">
                      {submission.seal_auth_note}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <form
                onSubmit={sealVerification}
                className="rounded-xl border border-border-strong bg-card p-4 shadow-paper sm:p-5"
              >
                <div className="mb-4 flex items-center gap-2">
                  <Stamp className="size-4 text-[#B23A1E]" />
                  <h3 className="font-serif text-[1.1rem] font-medium tracking-tight">Seal verification</h3>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="seal-name">Name</Label>
                    <Input
                      id="seal-name"
                      value={sealName}
                      onChange={(e) => setSealName(e.target.value)}
                      disabled={!canEdit || sealing}
                      required
                      maxLength={200}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="seal-role">Role</Label>
                    <Select
                      value={sealRole || undefined}
                      disabled={!canEdit || sealing}
                      onValueChange={(v) => setSealRole(v as EditorialSealRole)}
                    >
                      <SelectTrigger id="seal-role">
                        <SelectValue placeholder="Role" />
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
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="seal-note">Authentication note</Label>
                    <Textarea
                      id="seal-note"
                      value={sealNote}
                      onChange={(e) => setSealNote(e.target.value)}
                      disabled={!canEdit || sealing}
                      required
                      rows={3}
                      maxLength={5000}
                      placeholder="What you personally verified"
                    />
                  </div>
                </div>
                {sealError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-[12px] text-destructive"
                  >
                    {sealError}
                  </p>
                )}
                <div className="mt-4">
                  <IconTip label="Seal">
                    <Button
                      type="submit"
                      disabled={!canEdit || sealing || !sealName.trim() || !sealRole || !sealNote.trim()}
                    >
                      {sealing ? <Loader2 className="animate-spin" /> : <Stamp />}
                      Seal
                    </Button>
                  </IconTip>
                </div>
              </form>
            )}
          </Section>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <Accordion type="single" collapsible className="rounded-xl border border-border bg-card px-4 shadow-paper">
              <AccordionItem value="notes" className="border-0">
                <AccordionTrigger className="eyebrow py-3.5 hover:no-underline hover:text-foreground">
                  <span className="inline-flex items-center gap-2">
                    Notes
                    {notes.length > 0 && (
                      <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-muted-foreground">
                        {notes.length}
                      </span>
                    )}
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  {notes.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-[12px] text-muted-foreground">
                      No notes yet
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

                  <form onSubmit={postNote} className="mt-5 flex gap-3">
                    <Avatar>
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {initials(user.name)}
                      </AvatarFallback>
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
                        placeholder="Note for the desk"
                        rows={2}
                        maxLength={5000}
                      />
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <p className="text-[11px] text-muted-foreground">
                          {noteError ? (
                            <span className="text-destructive">{noteError}</span>
                          ) : (
                            '⌘/Ctrl + Enter'
                          )}
                        </p>
                        <IconTip label="Post">
                          <Button
                            type="submit"
                            size="icon"
                            disabled={!draft.trim() || posting}
                            aria-label="Post"
                          >
                            {posting ? <Loader2 className="animate-spin" /> : <Send />}
                          </Button>
                        </IconTip>
                      </div>
                    </div>
                  </form>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </motion.div>
        </div>

        <motion.aside
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.08, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-4 lg:sticky lg:top-8"
        >
          <Card className="p-4">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="status" className="inline-flex items-center gap-1">
                  Status
                </Label>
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

              <div className="space-y-1.5">
                <Label htmlFor="case-type">Case type</Label>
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
                    <SelectItem value="unset">Unset</SelectItem>
                    {CASE_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {CASE_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="assignee">Assignee</Label>
                  {canEdit && submission.assigned_to !== user.id && (
                    <IconTip label="Me">
                      <button
                        type="button"
                        disabled={saving !== null}
                        onClick={() => void patch('assignee', { assigned_to: user.id })}
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-hover hover:text-foreground disabled:opacity-50"
                        aria-label="Me"
                      >
                        <UserRound className="size-3.5" />
                      </button>
                    </IconTip>
                  )}
                </div>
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
              </div>
            </div>

            {saveError && (
              <p
                role="alert"
                className="mt-3 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-[12px] text-destructive"
              >
                {saveError}
              </p>
            )}
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-3">
              <Avatar className="size-9">
                <AvatarFallback>{initials(submission.submitter_name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{submission.submitter_name}</p>
                {(submission.submitter_role || submission.relationship_to_story) && (
                  <p className="truncate text-[11px] text-muted-foreground">
                    {[submission.submitter_role, submission.relationship_to_story?.replace(/_/g, ' ')]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <IconTip label="Email">
                  <a
                    href={`mailto:${submission.submitter_email}`}
                    className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-hover hover:text-foreground"
                    aria-label="Email"
                  >
                    <Mail className="size-3.5" />
                  </a>
                </IconTip>
                {submitterLi && (
                  <IconTip label="LinkedIn">
                    <a
                      href={submitterLi}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-hover hover:text-foreground"
                      aria-label="LinkedIn"
                    >
                      <span className="text-[10px] font-bold tracking-tight">in</span>
                    </a>
                  </IconTip>
                )}
                {submitterTw && (
                  <IconTip label="X">
                    <a
                      href={submitterTw}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex size-8 items-center justify-center rounded-md text-[11px] font-semibold text-muted-foreground hover:bg-hover hover:text-foreground"
                      aria-label="X"
                    >
                      𝕏
                    </a>
                  </IconTip>
                )}
              </div>
            </div>
            <Separator className="my-3" />
            <p className="truncate text-[11px] text-muted-foreground">{submission.submitter_email}</p>
          </Card>
        </motion.aside>
      </div>

      {distillMounted && (
        <Suspense fallback={null}>
          <DistillationSheet
            open={distillOpen}
            onOpenChange={setDistillOpen}
            artifacts={researchArtifacts.filter((artifact) => artifact.meta?.stage === 'distillation')}
            sourceText={String(
              researchArtifacts.find(
                (artifact) =>
                  typeof artifact.meta?.article_preview === 'string' &&
                  String(artifact.meta.article_preview).length > 40,
              )?.meta.article_preview ||
                researchArtifacts.find((artifact) => artifact.kind === 'original_story')?.excerpt ||
                '',
            )}
            running={
              submission.research_status === 'running' && submission.research_stage === 'distillation'
            }
            canRun={canEdit}
            onRun={() => void startDistillation()}
          />
        </Suspense>
      )}

      <Sheet open={intelOpen} onOpenChange={setIntelOpen}>
        <SheetContent side="right" className="sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Brain className="size-4 shrink-0" />
              Intelligence Briefing
            </SheetTitle>
            <SheetDescription>
              Research pipeline and editorial assessment for this nomination
            </SheetDescription>
            {pdfError && (
              <p role="alert" className="pt-1 text-[12px] text-destructive">
                {pdfError}
              </p>
            )}
          </SheetHeader>
          <SheetBody>
            <IntelligencePanel
              submission={submission}
              status={submission.research_status ?? 'idle'}
              stage={submission.research_stage}
              jobs={researchJobs}
              artifacts={researchArtifacts}
              canEdit={canEdit}
              researching={researching}
              analyzing={analyzing}
              onRerunResearch={() => void rerunResearch()}
              onReanalyze={() => void reanalyze()}
              onChallengeDistillation={challengeDistillation}
              challengingDistillation={challengingDistillation}
              onDownloadPdf={() => void downloadBriefPdf()}
              pdfBusy={pdfBusy}
              onUpdated={(next) => detail.mutate(() => next)}
            />
          </SheetBody>
        </SheetContent>
      </Sheet>

      {canRevise && (
        <SubmissionEditSheet
          open={editOpen}
          onOpenChange={(open) => {
            setEditOpen(open)
            if (!open) setReviseError(null)
          }}
          submission={submission}
          busy={revising}
          error={reviseError}
          onSave={saveRevision}
        />
      )}

      {canDraftStory && (
        <StoryDraftSheet
          open={storySheetOpen}
          onOpenChange={(open) => {
            setStorySheetOpen(open)
            if (!open) setStoryError(null)
          }}
          story={draftStory}
          busy={storyBusy}
          error={storyError}
          onSave={saveDraftStory}
          onPublish={publishDraftStory}
          onDelete={deleteDraftStory}
          publishLocked={storyPublishedFromSubmission}
          canEditImage={canEditStoryImages}
        />
      )}
    </TooltipProvider>
  )
}
