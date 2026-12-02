import { clearToken, getToken, UNAUTHORIZED_EVENT } from './auth'

// ---------------------------------------------------------------------------
// Types (mirror app/backend/src/routes/*)
// ---------------------------------------------------------------------------

/** Publishing lives on stories — nominations stop at accepted / rejected. */
export const SUBMISSION_STATUSES = [
  'new',
  'in_review',
  'needs_info',
  'accepted',
  'rejected',
] as const
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number]

export const STATUS_LABELS: Record<SubmissionStatus, string> = {
  new: 'New',
  in_review: 'In review',
  needs_info: 'Needs info',
  accepted: 'Accepted',
  rejected: 'Rejected',
}

export type UserRole = 'admin' | 'editor' | 'contributor'

export type DeskPageKey = 'overview' | 'submissions' | 'stories' | 'admin'

export interface DeskUser {
  id: number
  email: string
  name: string
  role: UserRole
  active?: boolean
  avatar_url?: string | null
  editorial_title?: string | null
}

export interface UserPermissions {
  pages: DeskPageKey[]
  can_manage_users: boolean
  can_edit_submissions: boolean
  /** Admin-only: revise nomination content fields */
  can_revise_submissions: boolean
  can_edit_stories: boolean
  /** Admin-only: upload / replace story hero images */
  can_edit_story_images: boolean
}

export interface AdminUser extends DeskUser {
  active: boolean
  created_at: string
  avatar_url: string | null
  editorial_title: string | null
}

export interface DeskPageMeta {
  key: DeskPageKey
  label: string
  path: string
  description: string
  sort_order: number
}

export interface AccessMatrix {
  pages: DeskPageMeta[]
  roles: UserRole[]
  access: Record<UserRole, DeskPageKey[]>
  notes?: { admin?: string }
  capabilities?: Record<UserRole, string[]>
}

export interface AdminPromptSummary {
  key: string
  category: string
  label: string
  description: string
  body: string
  updated_at: string | null
  updated_by: number | null
  updated_by_name: string | null
  dirty: boolean
  char_count: number
}

export interface AdminPromptDetail extends AdminPromptSummary {
  file_body: string
}

export type SubmissionContentPatch = {
  submitter_name?: string
  submitter_email?: string
  submitter_role?: string
  relationship_to_story?: string
  submitter_linkedin?: string
  submitter_twitter?: string
  outlet?: string
  country?: string
  story_title?: string
  story_url?: string
  theme?: string
  published_label?: string
  author_name?: string
  author_linkedin?: string
  author_twitter?: string
  author_website?: string
  claimed_case_type?: CaseType
  witness_summary?: string
  impact_summary?: string
  evidence_urls?: string[]
  notes?: string
}

export const CASE_TYPES = ['impact', 'bearing_witness', 'both', 'unclear'] as const
export type CaseType = (typeof CASE_TYPES)[number]

export const CASE_TYPE_LABELS: Record<CaseType, string> = {
  impact: 'Impact',
  bearing_witness: 'Bearing witness',
  both: 'Both',
  unclear: 'Unclear',
}

export type AiStatus = 'pending' | 'ready' | 'failed' | 'skipped'

export type ResearchStatus = 'idle' | 'queued' | 'running' | 'ready' | 'failed'

export type ResearchStage =
  | 'idle'
  | 'queued'
  | 'link_dossier'
  | 'mentions'
  | 'due_diligence'
  | 'distillation'
  | 'briefing'
  | 'complete'
  | 'failed'
  | string

export interface DueDiligenceAnalysis {
  subject_role?: 'author' | 'nominator' | string
  platform?: 'linkedin' | 'x' | 'website' | string
  identity_confidence?: number
  summary?: string
  headline_or_bio?: string
  current_affiliation?: string
  beat_or_expertise?: string[]
  credibility_signals?: string[]
  alignment_with_story?: string[]
  relationship_plausibility?: string[]
  conflict_or_risk_flags?: string[]
  follow_up_questions?: string[]
  missing_from_profile?: string[]
}

export type ResearchArtifactKind =
  | 'original_story'
  | 'evidence'
  | 'mention'
  | 'official'
  | 'video'
  | 'author'
  | 'other'

export interface ResearchArtifact {
  id: number
  submission_id: number
  job_id: number | null
  kind: ResearchArtifactKind
  url: string
  title: string
  excerpt: string
  source_label: string
  published_label: string
  meta: Record<string, unknown>
  status: 'pending' | 'ready' | 'failed'
  created_at: string
}

export interface ResearchJob {
  id: number
  submission_id: number
  stage: string
  status: 'queued' | 'running' | 'ready' | 'failed'
  error: string
  started_at: string | null
  finished_at: string | null
  created_at: string
}

export interface VerificationCheck {
  key: string
  label: string
  hint: string
}

export interface AiAnalysis {
  framework: string
  case_type: CaseType
  confidence: number
  rationale: string
  bearing_witness_signals: string[]
  impact_signals: string[]
  missing_evidence: string[]
  questions_for_editor: string[]
  trust_signals: {
    author_socials_present: boolean
    submitter_socials_present: boolean
    evidence_links_count: number
    notes: string
  }
  risk_flags: string[]
  editor_checklist_hints: Record<string, string>
}

export interface Submission {
  id: number
  /** Public UUID used in desk URLs */
  uuid: string
  submitter_name: string
  submitter_email: string
  submitter_role: string
  relationship_to_story: string
  submitter_linkedin: string
  submitter_twitter: string
  outlet: string
  country: string
  story_title: string
  story_url: string
  theme: string
  published_label: string
  author_name: string
  author_linkedin: string
  author_twitter: string
  author_website: string
  claimed_case_type: CaseType
  witness_summary: string
  impact_summary: string
  evidence_urls: string[]
  notes: string
  status: SubmissionStatus
  assigned_to: number | null
  assigned_to_name: string | null
  notes_count: number
  ai_status: AiStatus
  ai_analysis: AiAnalysis | null
  ai_analyzed_at: string | null
  editor_case_type: CaseType | null
  verification_checklist: Record<string, boolean>
  seal_reviewer_name: string
  seal_reviewer_role: string
  seal_auth_note: string
  sealed_at: string | null
  sealed_by: number | null
  sealed_by_name: string | null
  research_status?: ResearchStatus
  research_stage?: ResearchStage
  draft_story_id?: number | null
  linked_story?: {
    id: number
    slug: string
    title: string
    status: 'published' | 'draft'
  } | null
  created_at: string
  updated_at: string
}

export interface SubmissionDetail {
  submission: Submission
  notes: SubmissionNote[]
  research_artifacts: ResearchArtifact[]
  research_jobs?: ResearchJob[]
  verification_checks: VerificationCheck[]
  case_types: CaseType[]
  editorial_seal_roles: EditorialSealRole[]
}

export const EDITORIAL_SEAL_ROLES = [
  'Head of Editorial & Curation',
  'Research & Verification Manager',
  'Editorial Board Reviewer',
] as const
export type EditorialSealRole = (typeof EDITORIAL_SEAL_ROLES)[number]

export interface ProfilePatch {
  name?: string
  email?: string
  password?: string
  current_password?: string
  editorial_title?: EditorialSealRole | ''
  avatar_data_url?: string | null
}

export interface SubmissionNote {
  id: number
  submission_id: number
  user_id: number
  user_name: string
  body: string
  created_at: string
}

export interface RecentSubmission {
  id: number
  uuid?: string
  story_title: string
  outlet: string
  country: string
  status: SubmissionStatus
  created_at: string
  assigned_to_name: string | null
}

export interface DeskStats {
  submissions: {
    total: number
    by_status: Record<SubmissionStatus, number>
    open: number
    new_last_7_days: number
    unassigned: number
    assigned_to_me: number
  }
  stories: { total: number; published: number; draft: number }
  videos: number
  newsletter_subscribers: number
  recent_submissions: RecentSubmission[]
}

export type StoryStatus = 'published' | 'draft'

export interface StorySummary {
  id: number
  slug: string
  title: string
  lede: string
  theme: string
  country: string
  region: string
  year_label: string
  outlet: string
  outlet_type: string
  impact_type: string
  impact_summary: string
  hero_image: string | null
  hero_alt: string | null
  featured: boolean
  status: StoryStatus
  active?: boolean
  lat: number | null
  lng: number | null
  updated_at: string
}

export interface StoryDetail extends StorySummary {
  published_label: string
  method: string
  byline: string
  hero_caption: string | null
  bearing_witness: string[]
  what_changed: { title: string; text: string }[]
  what_changed_note: string
  why_it_mattered: string[]
  quote_text: string
  quote_attribution: string
  newsroom_today: string
  original_url: string | null
  secondary_link_label: string | null
  secondary_link_url: string | null
  support_label: string | null
  support_url: string | null
  created_at: string
  facts: { label: string; value: string }[]
}

export type StoryPatch = Partial<{
  title: string
  lede: string
  theme: string
  country: string
  region: string
  year_label: string
  outlet: string
  outlet_type: string
  published_label: string
  method: string
  impact_type: string
  impact_summary: string
  byline: string
  hero_image: string | null
  hero_alt: string | null
  hero_caption: string | null
  /** Admin-only data-URL upload; null clears an uploaded hero. */
  hero_image_data_url: string | null
  bearing_witness: string[]
  what_changed: { title: string; text: string }[]
  what_changed_note: string
  why_it_mattered: string[]
  quote_text: string
  quote_attribution: string
  newsroom_today: string
  original_url: string
  secondary_link_label: string
  secondary_link_url: string
  support_label: string
  support_url: string
  status: StoryStatus
  featured: boolean
}>

export interface Paged<T> {
  total: number
  page: number
  limit: number
  items: T[]
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  status: number
  details?: Record<string, string>

  constructor(status: number, message: string, details?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

type QueryValue = string | number | boolean | null | undefined
type Query = Record<string, QueryValue>

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  query?: Query
  /** Attach the stored bearer token and treat 401 as session expiry. Defaults to true. */
  auth?: boolean
  signal?: AbortSignal
}

function buildUrl(path: string, query?: Query): string {
  const url = `/api${path}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    params.set(key, String(value))
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true, signal } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }

  const text = await response.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    const payload = (data ?? {}) as { error?: string; details?: Record<string, string> }
    if (response.status === 401 && auth) {
      clearToken()
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }
    throw new ApiError(
      response.status,
      payload.error ?? `Request failed (${response.status})`,
      payload.details,
    )
  }

  return data as T
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

export interface SubmissionFilters {
  status?: string
  q?: string
  assigned_to?: string
  page?: number
  limit?: number
}

export interface StoryFilters {
  status?: StoryStatus
  q?: string
  page?: number
  limit?: number
}

export const PAGE_PATHS: Record<DeskPageKey, string> = {
  overview: '/desk',
  submissions: '/desk/submissions',
  stories: '/desk/stories',
  admin: '/desk/admin',
}

export function firstAllowedPath(pages: DeskPageKey[]): string {
  const order: DeskPageKey[] = ['overview', 'submissions', 'stories', 'admin']
  for (const key of order) {
    if (pages.includes(key)) return PAGE_PATHS[key]
  }
  return '/desk/login'
}

export function pathAllowed(pathname: string, pages: DeskPageKey[]): boolean {
  if (pathname === '/desk' || pathname === '/desk/') return pages.includes('overview')
  if (pathname.startsWith('/desk/submissions')) return pages.includes('submissions')
  if (pathname.startsWith('/desk/stories')) return pages.includes('stories')
  if (pathname.startsWith('/desk/admin')) return pages.includes('admin')
  return true
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: DeskUser; permissions: UserPermissions }>('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    }),

  me: (signal?: AbortSignal) =>
    request<{ user: DeskUser; permissions: UserPermissions }>('/auth/me', { signal }),

  updateProfile: (patch: ProfilePatch) =>
    request<{ user: DeskUser; permissions: UserPermissions }>('/auth/me', {
      method: 'PATCH',
      body: patch,
    }),

  stats: (signal?: AbortSignal) => request<DeskStats>('/desk/stats', { signal }),

  users: (signal?: AbortSignal) => request<{ users: DeskUser[] }>('/desk/users', { signal }),

  adminUsers: (signal?: AbortSignal) =>
    request<{ users: AdminUser[] }>('/desk/admin/users', { signal }),

  createAdminUser: (body: {
    email: string
    name: string
    password: string
    role: UserRole
    editorial_title?: EditorialSealRole | ''
    active?: boolean
    avatar_data_url?: string
  }) =>
    request<{ user: DeskUser }>('/desk/admin/users', {
      method: 'POST',
      body,
    }),

  patchAdminUser: (
    id: number | string,
    patch: Partial<{
      email: string
      name: string
      password: string
      role: UserRole
      active: boolean
      editorial_title: EditorialSealRole | ''
      avatar_data_url: string | null
    }>,
  ) =>
    request<{ user: DeskUser }>(`/desk/admin/users/${id}`, {
      method: 'PATCH',
      body: patch,
    }),

  deleteAdminUser: (id: number | string) =>
    request<{ ok: boolean }>(`/desk/admin/users/${id}`, { method: 'DELETE' }),

  accessMatrix: (signal?: AbortSignal) => request<AccessMatrix>('/desk/admin/access', { signal }),

  saveAccessMatrix: (access: Partial<Record<UserRole, DeskPageKey[]>>) =>
    request<AccessMatrix>('/desk/admin/access', {
      method: 'PUT',
      body: { access },
    }),

  resetAccessMatrix: () =>
    request<AccessMatrix>('/desk/admin/access/reset', { method: 'POST' }),

  adminPrompts: (signal?: AbortSignal) =>
    request<{ prompts: AdminPromptSummary[] }>('/desk/admin/prompts', { signal }),

  adminPrompt: (key: string, signal?: AbortSignal) =>
    request<{ prompt: AdminPromptDetail }>(`/desk/admin/prompts/${encodeURIComponent(key).replace(/%2F/g, '/')}`, {
      signal,
    }),

  saveAdminPrompt: (key: string, body: string) =>
    request<{ prompt: AdminPromptDetail }>(
      `/desk/admin/prompts/${key.split('/').map(encodeURIComponent).join('/')}`,
      { method: 'PUT', body: { body } },
    ),

  resetAdminPrompt: (key: string) =>
    request<{ prompt: AdminPromptDetail }>(
      `/desk/admin/prompts/${key.split('/').map(encodeURIComponent).join('/')}/reset`,
      { method: 'POST' },
    ),

  submissions: async (filters: SubmissionFilters, signal?: AbortSignal): Promise<Paged<Submission>> => {
    const res = await request<{ total: number; page: number; limit: number; submissions: Submission[] }>(
      '/desk/submissions',
      { query: { ...filters }, signal },
    )
    return { total: res.total, page: res.page, limit: res.limit, items: res.submissions }
  },

  submission: (id: number | string, signal?: AbortSignal) =>
    request<SubmissionDetail>(`/desk/submissions/${id}`, { signal }),

  patchSubmission: (
    id: number | string,
    patch: {
      status?: SubmissionStatus
      assigned_to?: number | null
      editor_case_type?: CaseType | null
      verification_checklist?: Record<string, boolean>
    } & SubmissionContentPatch,
  ) =>
    request<SubmissionDetail>(`/desk/submissions/${id}`, {
      method: 'PATCH',
      body: patch,
    }),

  addNote: (id: number | string, body: string) =>
    request<{ note: SubmissionNote }>(`/desk/submissions/${id}/notes`, {
      method: 'POST',
      body: { body },
    }),

  reanalyzeSubmission: (id: number | string) =>
    request<SubmissionDetail>(`/desk/submissions/${id}/analyze`, { method: 'POST' }),

  sealSubmission: (
    id: number | string,
    body: {
      seal_reviewer_name: string
      seal_reviewer_role: EditorialSealRole
      seal_auth_note: string
    },
  ) =>
    request<SubmissionDetail>(`/desk/submissions/${id}/seal`, { method: 'POST', body }),

  rerunResearch: (id: number | string) =>
    request<SubmissionDetail>(`/desk/submissions/${id}/research`, { method: 'POST' }),

  runDistillation: (id: number | string) =>
    request<SubmissionDetail>(`/desk/submissions/${id}/distillation`, { method: 'POST' }),

  challengeDistillation: (id: number | string, note: string) =>
    request<SubmissionDetail>(`/desk/submissions/${id}/distillation/challenge`, {
      method: 'POST',
      body: { note },
    }),

  draftQuestionsEmail: (id: number | string) =>
    request<{ to: string; subject: string; body: string }>(
      `/desk/submissions/${id}/questions-email/draft`,
      { method: 'POST' },
    ),

  sendQuestionsEmail: (id: number | string, body: { to: string; subject: string; body: string }) =>
    request<SubmissionDetail>(`/desk/submissions/${id}/questions-email`, {
      method: 'POST',
      body,
    }),

  draftStoryFromSubmission: (id: number | string) =>
    request<{ story: StoryDetail; submission: Submission; notes: SubmissionNote[] }>(
      `/desk/submissions/${id}/draft-story`,
      { method: 'POST' },
    ),

  stories: (filters: StoryFilters, signal?: AbortSignal) =>
    request<{ total: number; page?: number; limit?: number; stories: StorySummary[] }>('/desk/stories', {
      query: { ...filters },
      signal,
    }),

  story: (id: number | string, signal?: AbortSignal) =>
    request<{ story: StoryDetail }>(`/desk/stories/${id}`, { signal }),

  patchStory: (id: number | string, patch: StoryPatch) =>
    request<{ story: StoryDetail }>(`/desk/stories/${id}`, { method: 'PATCH', body: patch }),

  deleteStory: (id: number | string) =>
    request<{ story: StoryDetail; already_inactive: boolean }>(`/desk/stories/${id}`, {
      method: 'DELETE',
    }),
}

// ---------------------------------------------------------------------------
// Public site (no auth)
// ---------------------------------------------------------------------------

export interface PublicStory extends StorySummary {
  published_label: string
  method: string
  byline: string
  hero_caption: string | null
  bearing_witness: string[]
  what_changed: { title: string; text: string }[]
  what_changed_note: string
  why_it_mattered: string[]
  quote_text: string
  quote_attribution: string
  newsroom_today: string
  original_url: string | null
  secondary_link_label: string | null
  secondary_link_url: string | null
  support_label: string | null
  support_url: string | null
  created_at: string
  facts: { label: string; value: string }[]
}

export interface Theme {
  id: number
  name: string
  slug: string
  story_count: number
}

export interface PublicStoryFilters {
  theme?: string
  region?: string
  q?: string
  newsroom?: string
  impact?: string
  sort?: 'recent' | 'oldest' | 'country'
  featured?: boolean
}

export type FundingCategory = 'public' | 'platform' | 'philanthropy' | 'reader' | 'invest' | 'ownership'

export interface FundingModel {
  id: number
  category: FundingCategory
  where_label: string
  name: string
  text: string
  url: string
  link_text: string
  sort_order: number
}

export interface PublicVideo {
  id: number
  title: string
  theme: string
  meta: string
  length_label: string
  featured: boolean
  story_slug: string | null
  status: string
}

export interface CrisisStat {
  id: number
  region: 'us' | 'europe'
  figure: string
  text: string
  source: string
  url: string
}

export interface JournalismRole {
  id: number
  title: string
  text: string
}

export interface OrgObject {
  id: number
  n: string
  title: string
  text: string
}

export interface BoardMember {
  id: number
  name: string
  role: string
  bio: string
}

export interface SubmissionInput {
  submitter_name: string
  submitter_email: string
  submitter_role?: string
  relationship_to_story?: string
  submitter_linkedin?: string
  submitter_twitter?: string
  outlet: string
  country: string
  story_title: string
  story_url: string
  theme?: string
  published_label?: string
  author_name?: string
  author_linkedin?: string
  author_twitter?: string
  author_website?: string
  claimed_case_type?: CaseType
  witness_summary?: string
  impact_summary?: string
  evidence_urls?: string[]
  notes?: string
}

export interface SubmissionMeta {
  case_types: Array<{ key: CaseType; label: string; description: string }>
  relationships: Array<{ key: string; label: string }>
  verification_checks: VerificationCheck[]
  framework: { name: string; version: string; summary: string }
}

export const publicApi = {
  stories: (filters: PublicStoryFilters = {}, signal?: AbortSignal) =>
    request<{ total: number; stories: StorySummary[] }>('/stories', {
      query: { ...filters, featured: filters.featured ? '1' : undefined },
      auth: false,
      signal,
    }),

  story: (slug: string, signal?: AbortSignal) =>
    request<{ story: PublicStory; related: StorySummary[] }>(`/stories/${encodeURIComponent(slug)}`, {
      auth: false,
      signal,
    }),

  themes: (signal?: AbortSignal) => request<{ themes: Theme[] }>('/themes', { auth: false, signal }),

  fundingModels: (signal?: AbortSignal) =>
    request<{
      categories: FundingCategory[]
      models: FundingModel[]
      grouped: Record<FundingCategory, FundingModel[]>
    }>('/funding-models', { auth: false, signal }),

  videos: (theme?: string, signal?: AbortSignal) =>
    request<{ featured: PublicVideo | null; videos: PublicVideo[] }>('/videos', {
      query: { theme },
      auth: false,
      signal,
    }),

  whyItMatters: (signal?: AbortSignal) =>
    request<{ stats: CrisisStat[]; usStats: CrisisStat[]; euStats: CrisisStat[]; roles: JournalismRole[] }>(
      '/why-it-matters',
      { auth: false, signal },
    ),

  about: (signal?: AbortSignal) =>
    request<{ objects: OrgObject[]; board: BoardMember[] }>('/about', { auth: false, signal }),

  subscribe: (email: string) =>
    request<{ ok: true }>('/newsletter', { method: 'POST', body: { email }, auth: false }),

  submitMeta: (signal?: AbortSignal) =>
    request<SubmissionMeta>('/submissions/meta', { auth: false, signal }),

  submitStory: (input: SubmissionInput) =>
    request<{ ok: true; id: string; uuid: string; ai_status: AiStatus }>('/submissions', {
      method: 'POST',
      body: input,
      auth: false,
    }),
}
