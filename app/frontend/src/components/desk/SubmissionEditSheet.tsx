import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { useFetch } from '@/hooks/use-fetch'
import {
  api,
  CASE_TYPE_LABELS,
  CASE_TYPES,
  publicApi,
  type CaseType,
  type Submission,
  type SubmissionContentPatch,
} from '@/lib/api'
import { COUNTRIES } from '@/lib/countries'

type FormState = {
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
  evidence_urls: string
  notes: string
}

function fromSubmission(s: Submission): FormState {
  return {
    submitter_name: s.submitter_name || '',
    submitter_email: s.submitter_email || '',
    submitter_role: s.submitter_role || '',
    relationship_to_story: s.relationship_to_story || '',
    submitter_linkedin: s.submitter_linkedin || '',
    submitter_twitter: s.submitter_twitter || '',
    outlet: s.outlet || '',
    country: s.country || '',
    story_title: s.story_title || '',
    story_url: s.story_url || '',
    theme: s.theme || '',
    published_label: s.published_label || '',
    author_name: s.author_name || '',
    author_linkedin: s.author_linkedin || '',
    author_twitter: s.author_twitter || '',
    author_website: s.author_website || '',
    claimed_case_type: s.claimed_case_type || 'unclear',
    witness_summary: s.witness_summary || '',
    impact_summary: s.impact_summary || '',
    evidence_urls: (s.evidence_urls || []).join('\n'),
    notes: s.notes || '',
  }
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-[12px] text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}

export function SubmissionEditSheet({
  open,
  onOpenChange,
  submission,
  busy,
  error,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  submission: Submission
  busy: boolean
  error: string | null
  onSave: (patch: SubmissionContentPatch) => Promise<void> | void
}) {
  const [form, setForm] = useState<FormState>(() => fromSubmission(submission))
  const themes = useFetch((s) => publicApi.themes(s), [])
  const meta = useFetch((s) => publicApi.submitMeta(s), [])
  const relationships = meta.data?.relationships ?? []

  useEffect(() => {
    if (open) setForm(fromSubmission(submission))
  }, [open, submission])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const dirtyPatch = useMemo(() => {
    const original = fromSubmission(submission)
    const patch: SubmissionContentPatch = {}
    ;(Object.keys(form) as (keyof FormState)[]).forEach((key) => {
      if (form[key] === original[key]) return
      if (key === 'evidence_urls') {
        const urls = form.evidence_urls
          .split('\n')
          .map((u) => u.trim())
          .filter(Boolean)
        const prev = (submission.evidence_urls || []).map((u) => u.trim()).filter(Boolean)
        if (urls.join('\n') !== prev.join('\n')) patch.evidence_urls = urls
        return
      }
      if (key === 'claimed_case_type') {
        patch.claimed_case_type = form.claimed_case_type
        return
      }
      ;(patch as Record<string, string>)[key] = form[key]
    })
    return patch
  }, [form, submission])

  const canSave = Object.keys(dirtyPatch).length > 0 && !busy

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Edit nomination</SheetTitle>
          <SheetDescription>
            Admin-only. Updates story, author, and nominator fields. Workflow status stays on the
            main page.
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          <form
            className="space-y-6 pb-6"
            onSubmit={(e) => {
              e.preventDefault()
              if (!canSave) return
              void onSave(dirtyPatch)
            }}
          >
            <section className="space-y-3">
              <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Story
              </h3>
              <Field label="Title" htmlFor="edit-story-title">
                <Input
                  id="edit-story-title"
                  value={form.story_title}
                  onChange={(e) => set('story_title', e.target.value)}
                  disabled={busy}
                />
              </Field>
              <Field label="URL" htmlFor="edit-story-url">
                <Input
                  id="edit-story-url"
                  value={form.story_url}
                  onChange={(e) => set('story_url', e.target.value)}
                  disabled={busy}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Outlet" htmlFor="edit-outlet">
                  <Input
                    id="edit-outlet"
                    value={form.outlet}
                    onChange={(e) => set('outlet', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="Country">
                  <Select
                    value={form.country || undefined}
                    onValueChange={(v) => set('country', v)}
                    disabled={busy}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Theme">
                  <Select
                    value={form.theme || '__none__'}
                    onValueChange={(v) => set('theme', v === '__none__' ? '' : v)}
                    disabled={busy}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Theme" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">No theme</SelectItem>
                      {(themes.data?.themes ?? []).map((t) => (
                        <SelectItem key={t.id ?? t.name} value={t.name}>
                          {t.name}
                        </SelectItem>
                      ))}
                      {form.theme &&
                        !(themes.data?.themes ?? []).some((t) => t.name === form.theme) && (
                          <SelectItem value={form.theme}>{form.theme}</SelectItem>
                        )}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Published" htmlFor="edit-published">
                  <Input
                    id="edit-published"
                    value={form.published_label}
                    onChange={(e) => set('published_label', e.target.value)}
                    disabled={busy}
                    placeholder="e.g. March 2024"
                  />
                </Field>
              </div>
              <Field label="Claimed case type">
                <Select
                  value={form.claimed_case_type}
                  onValueChange={(v) => set('claimed_case_type', v as CaseType)}
                  disabled={busy}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CASE_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {CASE_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Bearing witness" htmlFor="edit-witness">
                <Textarea
                  id="edit-witness"
                  rows={4}
                  value={form.witness_summary}
                  onChange={(e) => set('witness_summary', e.target.value)}
                  disabled={busy}
                />
              </Field>
              <Field label="What changed" htmlFor="edit-impact">
                <Textarea
                  id="edit-impact"
                  rows={4}
                  value={form.impact_summary}
                  onChange={(e) => set('impact_summary', e.target.value)}
                  disabled={busy}
                />
              </Field>
              <Field label="Evidence URLs (one per line)" htmlFor="edit-evidence">
                <Textarea
                  id="edit-evidence"
                  rows={3}
                  value={form.evidence_urls}
                  onChange={(e) => set('evidence_urls', e.target.value)}
                  disabled={busy}
                />
              </Field>
              <Field label="Submitter notes" htmlFor="edit-notes">
                <Textarea
                  id="edit-notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => set('notes', e.target.value)}
                  disabled={busy}
                />
              </Field>
            </section>

            <section className="space-y-3">
              <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Author
              </h3>
              <Field label="Name" htmlFor="edit-author-name">
                <Input
                  id="edit-author-name"
                  value={form.author_name}
                  onChange={(e) => set('author_name', e.target.value)}
                  disabled={busy}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="LinkedIn" htmlFor="edit-author-li">
                  <Input
                    id="edit-author-li"
                    value={form.author_linkedin}
                    onChange={(e) => set('author_linkedin', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="X / Twitter" htmlFor="edit-author-x">
                  <Input
                    id="edit-author-x"
                    value={form.author_twitter}
                    onChange={(e) => set('author_twitter', e.target.value)}
                    disabled={busy}
                  />
                </Field>
              </div>
              <Field label="Website" htmlFor="edit-author-web">
                <Input
                  id="edit-author-web"
                  value={form.author_website}
                  onChange={(e) => set('author_website', e.target.value)}
                  disabled={busy}
                  placeholder="https://…"
                />
              </Field>
            </section>

            <section className="space-y-3">
              <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Nominator
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name" htmlFor="edit-submitter-name">
                  <Input
                    id="edit-submitter-name"
                    value={form.submitter_name}
                    onChange={(e) => set('submitter_name', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="Email" htmlFor="edit-submitter-email">
                  <Input
                    id="edit-submitter-email"
                    type="email"
                    value={form.submitter_email}
                    onChange={(e) => set('submitter_email', e.target.value)}
                    disabled={busy}
                  />
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Role" htmlFor="edit-submitter-role">
                  <Input
                    id="edit-submitter-role"
                    value={form.submitter_role}
                    onChange={(e) => set('submitter_role', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="Relationship">
                  <Select
                    value={form.relationship_to_story || '__none__'}
                    onValueChange={(v) => set('relationship_to_story', v === '__none__' ? '' : v)}
                    disabled={busy}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Relationship" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Not set</SelectItem>
                      {relationships.map((r) => (
                        <SelectItem key={r.key} value={r.key}>
                          {r.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="LinkedIn" htmlFor="edit-submitter-li">
                  <Input
                    id="edit-submitter-li"
                    value={form.submitter_linkedin}
                    onChange={(e) => set('submitter_linkedin', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="X / Twitter" htmlFor="edit-submitter-x">
                  <Input
                    id="edit-submitter-x"
                    value={form.submitter_twitter}
                    onChange={(e) => set('submitter_twitter', e.target.value)}
                    disabled={busy}
                  />
                </Field>
              </div>
            </section>

            {error && (
              <p role="alert" className="text-[13px] text-destructive">
                {error}
              </p>
            )}

            <div className="flex items-center gap-2 border-t border-border pt-4">
              <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!canSave}>
                {busy ? <Loader2 className="animate-spin" /> : null}
                Save changes
              </Button>
            </div>
          </form>
        </SheetBody>
      </SheetContent>
    </Sheet>
  )
}
