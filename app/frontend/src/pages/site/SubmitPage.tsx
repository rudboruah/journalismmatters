import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { PageIntro } from '@/components/site/Reveal'
import { Container, Eyebrow, Lede, PageH1 } from '@/components/site/ui'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useFetch } from '@/hooks/use-fetch'
import { COUNTRIES } from '@/lib/countries'
import { ApiError, publicApi, type CaseType, type SubmissionInput } from '@/lib/api'
import { cn } from '@/lib/utils'

const fieldInput =
  'h-11 rounded-[4px] border-[#8C8C8C] bg-white text-[16px] shadow-none hover:border-[#1A1A1A] focus-visible:border-[#B23A1E] focus-visible:ring-[#B23A1E]/20'

function Field({
  label,
  htmlFor,
  error,
  required,
  hint,
  children,
  className,
}: {
  label: string
  htmlFor?: string
  error?: string
  required?: boolean
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={htmlFor} className="text-[14px] font-semibold text-foreground">
        {label}
        {required && (
          <span aria-hidden className="text-[#B23A1E]">
            {' '}
            *
          </span>
        )}
      </Label>
      {children}
      {hint && !error && <p className="m-0 text-[13px] text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="m-0 text-[13px] text-[#B23A1E]">
          {error}
        </p>
      )}
    </div>
  )
}

const EMPTY: SubmissionInput = {
  submitter_name: '',
  submitter_email: '',
  submitter_role: '',
  relationship_to_story: '',
  submitter_linkedin: '',
  submitter_twitter: '',
  outlet: '',
  country: '',
  story_title: '',
  story_url: '',
  theme: '',
  published_label: '',
  author_name: '',
  author_linkedin: '',
  author_twitter: '',
  author_website: '',
  claimed_case_type: 'unclear',
  witness_summary: '',
  impact_summary: '',
  evidence_urls: [''],
  notes: '',
}

export default function SubmitPage() {
  const [form, setForm] = useState<SubmissionInput>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const themes = useFetch((s) => publicApi.themes(s), [])
  const meta = useFetch((s) => publicApi.submitMeta(s), [])

  const caseTypes = meta.data?.case_types ?? []
  const relationships = meta.data?.relationships ?? []

  const claimed = (form.claimed_case_type ?? 'unclear') as CaseType
  const needsWitness = claimed === 'bearing_witness' || claimed === 'both' || claimed === 'unclear'
  const needsImpact = claimed === 'impact' || claimed === 'both' || claimed === 'unclear'

  const set = <K extends keyof SubmissionInput>(key: K, value: SubmissionInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const evidenceUrls = useMemo(() => form.evidence_urls ?? [''], [form.evidence_urls])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setErrors({})
    setFormError('')
    if (!form.country.trim()) {
      setErrors({ country: 'Please select a country' })
      return
    }
    setSending(true)
    try {
      const payload: SubmissionInput = {
        ...form,
        evidence_urls: evidenceUrls.map((u) => u.trim()).filter(Boolean),
      }
      await publicApi.submitStory(payload)
      setDone(true)
      window.scrollTo({ top: 0 })
    } catch (err) {
      if (err instanceof ApiError && err.details) setErrors(err.details)
      setFormError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setSending(false)
    }
  }

  if (done) {
    return (
      <Container as="section" className="flex flex-col gap-6 pb-[88px] pt-16 lg:pt-[88px]">
        <Eyebrow>Submit a story</Eyebrow>
        <PageH1>Thank you</PageH1>
        <Lede>
          We have received your nomination. Our editors will review it against the Impact Documentation Protocol and
          may follow up at {form.submitter_email}.
        </Lede>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline" size="lg" className="rounded-[4px]">
            <Link to="/stories">Browse impact stories</Link>
          </Button>
          <Button
            type="button"
            size="lg"
            className="rounded-[4px]"
            onClick={() => {
              setForm(EMPTY)
              setDone(false)
            }}
          >
            Nominate another story
          </Button>
        </div>
      </Container>
    )
  }

  return (
    <Container as="section" className="pb-[88px] pt-16 lg:pt-[88px]">
      <PageIntro className="mb-10 max-w-[720px]">
        <Eyebrow>Submit a story</Eyebrow>
        <PageH1>Nominate reporting that put something on the record, or changed something.</PageH1>
      </PageIntro>

      <form onSubmit={onSubmit} noValidate={false} className="flex max-w-[880px] flex-col gap-6 sm:gap-8">
        <Card className="rounded-[4px] border-[#D6D6D6] bg-[#FAFAF8] shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[1.35rem]">About you</CardTitle>
            <CardDescription className="text-[14px]">
              Who is nominating this story, and how are you connected to it?
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Your name" htmlFor="submitter_name" required error={errors.submitter_name}>
              <Input
                id="submitter_name"
                required
                maxLength={200}
                autoComplete="name"
                className={fieldInput}
                value={form.submitter_name}
                onChange={(e) => set('submitter_name', e.target.value)}
              />
            </Field>
            <Field label="Email" htmlFor="submitter_email" required error={errors.submitter_email}>
              <Input
                id="submitter_email"
                type="email"
                required
                autoComplete="email"
                className={fieldInput}
                value={form.submitter_email}
                onChange={(e) => set('submitter_email', e.target.value)}
              />
            </Field>
            <Field label="Your role" htmlFor="submitter_role" error={errors.submitter_role}>
              <Input
                id="submitter_role"
                maxLength={200}
                placeholder="e.g. Editor, reporter, reader"
                className={fieldInput}
                value={form.submitter_role}
                onChange={(e) => set('submitter_role', e.target.value)}
              />
            </Field>
            <Field label="Relationship to the story" error={errors.relationship_to_story}>
              <Select
                value={form.relationship_to_story || undefined}
                onValueChange={(v) => set('relationship_to_story', v)}
              >
                <SelectTrigger className={cn(fieldInput, 'w-full')} aria-label="Relationship to the story">
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {relationships.map((r) => (
                    <SelectItem key={r.key} value={r.key}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Your LinkedIn" htmlFor="submitter_linkedin" error={errors.submitter_linkedin}>
              <Input
                id="submitter_linkedin"
                maxLength={500}
                placeholder="https://linkedin.com/in/…"
                className={fieldInput}
                value={form.submitter_linkedin}
                onChange={(e) => set('submitter_linkedin', e.target.value)}
              />
            </Field>
            <Field label="Your X / Twitter" htmlFor="submitter_twitter" error={errors.submitter_twitter}>
              <Input
                id="submitter_twitter"
                maxLength={500}
                placeholder="@handle or https://x.com/…"
                className={fieldInput}
                value={form.submitter_twitter}
                onChange={(e) => set('submitter_twitter', e.target.value)}
              />
            </Field>
          </CardContent>
        </Card>

        <Card className="rounded-[4px] border-[#D6D6D6] bg-[#FAFAF8] shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[1.35rem]">The story</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <Field label="Story title" htmlFor="story_title" required error={errors.story_title}>
              <Input
                id="story_title"
                required
                maxLength={300}
                className={fieldInput}
                value={form.story_title}
                onChange={(e) => set('story_title', e.target.value)}
              />
            </Field>
            <Field label="Link to the reporting" htmlFor="story_url" required error={errors.story_url}>
              <Input
                id="story_url"
                type="url"
                required
                maxLength={2000}
                placeholder="https://"
                className={fieldInput}
                value={form.story_url}
                onChange={(e) => set('story_url', e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label="Outlet" htmlFor="outlet" required error={errors.outlet}>
                <Input
                  id="outlet"
                  required
                  maxLength={200}
                  className={fieldInput}
                  value={form.outlet}
                  onChange={(e) => set('outlet', e.target.value)}
                />
              </Field>
              <Field label="Country" required error={errors.country}>
                <Select value={form.country || undefined} onValueChange={(v) => set('country', v)}>
                  <SelectTrigger className={cn(fieldInput, 'w-full')} aria-label="Country">
                    <SelectValue placeholder="Select a country" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {COUNTRIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Theme" error={errors.theme}>
                <Select
                  value={form.theme || undefined}
                  onValueChange={(v) => set('theme', v === '__none__' ? '' : v)}
                >
                  <SelectTrigger className={cn(fieldInput, 'w-full')} aria-label="Theme">
                    <SelectValue placeholder="Select a theme" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No theme</SelectItem>
                    {(themes.data?.themes ?? []).map((t) => (
                      <SelectItem key={t.id} value={t.name}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="When was it published?"
                htmlFor="published_label"
                error={errors.published_label}
                hint="Pick the original publication date."
              >
                <Input
                  id="published_label"
                  type="date"
                  className={cn(fieldInput, 'appearance-auto')}
                  value={form.published_label || ''}
                  onChange={(e) => set('published_label', e.target.value)}
                  max={new Date().toISOString().slice(0, 10)}
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Author / byline" htmlFor="author_name" error={errors.author_name}>
                <Input
                  id="author_name"
                  maxLength={300}
                  className={fieldInput}
                  value={form.author_name}
                  onChange={(e) => set('author_name', e.target.value)}
                />
              </Field>
              <Field label="Author LinkedIn" htmlFor="author_linkedin" error={errors.author_linkedin}>
                <Input
                  id="author_linkedin"
                  maxLength={500}
                  placeholder="https://linkedin.com/in/…"
                  className={fieldInput}
                  value={form.author_linkedin}
                  onChange={(e) => set('author_linkedin', e.target.value)}
                />
              </Field>
              <Field label="Author X / Twitter" htmlFor="author_twitter" error={errors.author_twitter} className="sm:col-span-2 lg:col-span-1">
                <Input
                  id="author_twitter"
                  maxLength={500}
                  placeholder="@handle or https://x.com/…"
                  className={fieldInput}
                  value={form.author_twitter}
                  onChange={(e) => set('author_twitter', e.target.value)}
                />
              </Field>
              <Field label="Author website" htmlFor="author_website" error={errors.author_website} className="sm:col-span-2 lg:col-span-3">
                <Input
                  id="author_website"
                  maxLength={500}
                  placeholder="https://…"
                  className={fieldInput}
                  value={form.author_website}
                  onChange={(e) => set('author_website', e.target.value)}
                />
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[4px] border-[#D6D6D6] bg-[#FAFAF8] shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[1.35rem]">What kind of case is this?</CardTitle>
          </CardHeader>
          <CardContent>
            <fieldset className="m-0 border-0 p-0">
              <legend className="sr-only">Case type</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(caseTypes.length
                  ? caseTypes
                  : [
                      {
                        key: 'impact' as CaseType,
                        label: 'Impact',
                        description: 'Reporting led to a concrete civic outcome.',
                      },
                      {
                        key: 'bearing_witness' as CaseType,
                        label: 'Bearing witness',
                        description: 'Something important was put on the record.',
                      },
                      {
                        key: 'both' as CaseType,
                        label: 'Both',
                        description: 'Clear documentation and a documented outcome.',
                      },
                      {
                        key: 'unclear' as CaseType,
                        label: 'Not sure yet',
                        description: 'Editors will help classify.',
                      },
                    ]
                ).map((opt) => {
                  const selected = claimed === opt.key
                  return (
                    <Label
                      key={opt.key}
                      className={cn(
                        'flex cursor-pointer flex-col gap-1 rounded-[4px] border bg-white p-4 font-normal transition-colors',
                        selected
                          ? 'border-[#B23A1E] ring-1 ring-[#B23A1E]'
                          : 'border-[#8C8C8C] hover:border-[#1A1A1A]',
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="claimed_case_type"
                          value={opt.key}
                          checked={selected}
                          onChange={() => set('claimed_case_type', opt.key)}
                          className="accent-[#B23A1E]"
                        />
                        <span className="text-[15px] font-semibold">{opt.label}</span>
                      </span>
                      <span className="pl-6 text-[13px] leading-snug text-muted-foreground">{opt.description}</span>
                    </Label>
                  )
                })}
              </div>
            </fieldset>
            {errors.claimed_case_type && (
              <p role="alert" className="mt-3 mb-0 text-[13px] text-[#B23A1E]">
                {errors.claimed_case_type}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-[4px] border-[#D6D6D6] bg-[#FAFAF8] shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[1.35rem]">Document the claims</CardTitle>
            <CardDescription className="text-[14px]">
              Separate what was reported from what changed. At least one of these fields is required.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {needsWitness && (
              <Field
                label="What was put on the record?"
                htmlFor="witness_summary"
                required={claimed === 'bearing_witness' || claimed === 'both'}
                error={errors.witness_summary}
              >
                <Textarea
                  id="witness_summary"
                  rows={4}
                  maxLength={5000}
                  required={claimed === 'bearing_witness' || claimed === 'both'}
                  className={cn(fieldInput, 'min-h-[120px] py-3 text-[16px] leading-[1.5]')}
                  value={form.witness_summary}
                  onChange={(e) => set('witness_summary', e.target.value)}
                />
              </Field>
            )}
            {needsImpact && (
              <Field
                label="What changed afterward?"
                htmlFor="impact_summary"
                required={claimed === 'impact' || claimed === 'both'}
                error={errors.impact_summary}
              >
                <Textarea
                  id="impact_summary"
                  rows={4}
                  maxLength={5000}
                  required={claimed === 'impact' || claimed === 'both'}
                  className={cn(fieldInput, 'min-h-[120px] py-3 text-[16px] leading-[1.5]')}
                  value={form.impact_summary}
                  onChange={(e) => set('impact_summary', e.target.value)}
                />
              </Field>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-[4px] border-[#D6D6D6] bg-[#FAFAF8] shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[1.35rem]">Independent evidence</CardTitle>
            <CardDescription className="text-[14px]">
              Links to official notices, follow-up coverage, court records, or other primary sources that support the
              claims. Strongest for impact cases.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {evidenceUrls.map((url, i) => (
              <div key={i} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  type="url"
                  maxLength={2000}
                  placeholder="https://"
                  value={url}
                  onChange={(e) => {
                    const next = [...evidenceUrls]
                    next[i] = e.target.value
                    set('evidence_urls', next)
                  }}
                  className={cn(fieldInput, 'min-w-0 flex-1')}
                  aria-label={`Evidence URL ${i + 1}`}
                />
                {evidenceUrls.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    className="shrink-0 rounded-[4px] border-[#8C8C8C]"
                    onClick={() => set('evidence_urls', evidenceUrls.filter((_, j) => j !== i))}
                  >
                    Remove
                  </Button>
                )}
              </div>
            ))}
            {evidenceUrls.length < 10 && (
              <Button
                type="button"
                variant="link"
                className="h-auto w-fit px-0 text-[14px]"
                onClick={() => set('evidence_urls', [...evidenceUrls, ''])}
              >
                Add another link
              </Button>
            )}
            {errors.evidence_urls && (
              <p role="alert" className="m-0 text-[13px] text-[#B23A1E]">
                {errors.evidence_urls}
              </p>
            )}
          </CardContent>
        </Card>

        <Field label="Anything else we should know?" htmlFor="notes" error={errors.notes}>
          <Textarea
            id="notes"
            rows={3}
            maxLength={5000}
            className={cn(fieldInput, 'min-h-[96px] py-3 text-[16px] leading-[1.5]')}
            value={form.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </Field>

        {formError && (
          <p role="alert" className="m-0 text-[15px] text-[#B23A1E]">
            {formError}
          </p>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
          <Button
            type="submit"
            size="lg"
            disabled={sending}
            variant="accent"
            className="w-full rounded-[4px] sm:w-auto"
          >
            {sending ? <Loader2 className="animate-spin" /> : null}
            {sending ? 'Sending…' : 'Submit nomination'}
          </Button>
          <Button asChild variant="link" className="h-auto px-0 text-[15px]">
            <Link to="/stories">Browse stories first</Link>
          </Button>
        </div>
      </form>
    </Container>
  )
}
