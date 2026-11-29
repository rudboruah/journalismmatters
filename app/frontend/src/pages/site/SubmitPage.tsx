import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PageIntro } from '@/components/site/Reveal'
import { Container, Eyebrow, Lede, OutlineButton, PageH1 } from '@/components/site/ui'
import { useFetch } from '@/hooks/use-fetch'
import { ApiError, publicApi, type CaseType, type SubmissionInput } from '@/lib/api'
import { cn } from '@/lib/utils'

const inputCls = 'min-h-12 w-full rounded-[4px] border border-[#8C8C8C] bg-white px-[14px] text-[16px]'
const sectionCls = 'rounded-[4px] border border-[#D6D6D6] bg-[#FAFAF8] p-5 sm:p-6'

function Field({
  label,
  error,
  required,
  hint,
  children,
  className,
}: {
  label: string
  error?: string
  required?: boolean
  hint?: string
  children: (id: string) => ReactNode
  className?: string
}) {
  const id = useId()
  return (
    <div className={cn('flex flex-col gap-[6px]', className)}>
      <label htmlFor={id} className="text-[14px] font-semibold">
        {label}
        {required && (
          <span aria-hidden className="text-[#B23A1E]">
            {' '}
            *
          </span>
        )}
      </label>
      {children(id)}
      {hint && !error && <p className="m-0 text-[13px] text-[#595959]">{hint}</p>}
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

  const bind = (key: keyof SubmissionInput) => ({
    value: (form[key] as string) ?? '',
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
  })

  const evidenceUrls = useMemo(() => form.evidence_urls ?? [''], [form.evidence_urls])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSending(true)
    setErrors({})
    setFormError('')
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
          <OutlineButton to="/stories">Browse impact stories</OutlineButton>
          <button
            type="button"
            onClick={() => {
              setForm(EMPTY)
              setDone(false)
            }}
            className="cursor-pointer rounded-[4px] border-0 bg-[#1A1A1A] px-[22px] py-[14px] font-medium text-white"
          >
            Nominate another story
          </button>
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

      <form onSubmit={onSubmit} noValidate={false} className="flex max-w-[880px] flex-col gap-8">
        {/* Nominator */}
        <div className={sectionCls}>
          <h2 className="m-0 mb-1 font-serif text-[1.35rem] font-medium tracking-[-0.01em]">About you</h2>
          <p className="mb-5 mt-0 text-[14px] text-[#595959]">
            Who is nominating this story, and how are you connected to it?
          </p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-5">
            <Field label="Your name" required error={errors.submitter_name}>
              {(id) => (
                <input
                  id={id}
                  required
                  maxLength={200}
                  autoComplete="name"
                  className={inputCls}
                  {...bind('submitter_name')}
                />
              )}
            </Field>
            <Field label="Email" required error={errors.submitter_email}>
              {(id) => (
                <input
                  id={id}
                  type="email"
                  required
                  autoComplete="email"
                  className={inputCls}
                  {...bind('submitter_email')}
                />
              )}
            </Field>
            <Field label="Your role" error={errors.submitter_role}>
              {(id) => (
                <input
                  id={id}
                  maxLength={200}
                  placeholder="e.g. Editor, reporter, reader"
                  className={cn(inputCls, 'placeholder:text-[#8C8C8C]')}
                  {...bind('submitter_role')}
                />
              )}
            </Field>
            <Field label="Relationship to the story" error={errors.relationship_to_story}>
              {(id) => (
                <select id={id} className={inputCls} {...bind('relationship_to_story')}>
                  <option value="">Select…</option>
                  {relationships.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Your LinkedIn" error={errors.submitter_linkedin}>
              {(id) => (
                <input
                  id={id}
                  maxLength={500}
                  placeholder="https://linkedin.com/in/…"
                  className={inputCls}
                  {...bind('submitter_linkedin')}
                />
              )}
            </Field>
            <Field label="Your X / Twitter" error={errors.submitter_twitter}>
              {(id) => (
                <input
                  id={id}
                  maxLength={500}
                  placeholder="@handle or https://x.com/…"
                  className={inputCls}
                  {...bind('submitter_twitter')}
                />
              )}
            </Field>
          </div>
        </div>

        {/* Story */}
        <div className={sectionCls}>
          <h2 className="m-0 mb-5 font-serif text-[1.35rem] font-medium tracking-[-0.01em]">The story</h2>
          <div className="flex flex-col gap-5">
            <Field label="Story title" required error={errors.story_title}>
              {(id) => <input id={id} required maxLength={300} className={inputCls} {...bind('story_title')} />}
            </Field>
            <Field label="Link to the reporting" required error={errors.story_url}>
              {(id) => (
                <input
                  id={id}
                  type="url"
                  required
                  maxLength={2000}
                  placeholder="https://"
                  className={inputCls}
                  {...bind('story_url')}
                />
              )}
            </Field>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-5">
              <Field label="Outlet" required error={errors.outlet}>
                {(id) => <input id={id} required maxLength={200} className={inputCls} {...bind('outlet')} />}
              </Field>
              <Field label="Country" required error={errors.country}>
                {(id) => <input id={id} required maxLength={100} className={inputCls} {...bind('country')} />}
              </Field>
              <Field label="Theme" error={errors.theme}>
                {(id) => (
                  <select id={id} className={inputCls} {...bind('theme')}>
                    <option value="">Select a theme</option>
                    {(themes.data?.themes ?? []).map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="When was it published?" error={errors.published_label}>
                {(id) => <input id={id} maxLength={200} className={inputCls} {...bind('published_label')} />}
              </Field>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-5">
              <Field label="Author / byline" error={errors.author_name}>
                {(id) => <input id={id} maxLength={300} className={inputCls} {...bind('author_name')} />}
              </Field>
              <Field label="Author LinkedIn" error={errors.author_linkedin}>
                {(id) => (
                  <input
                    id={id}
                    maxLength={500}
                    placeholder="https://linkedin.com/in/…"
                    className={inputCls}
                    {...bind('author_linkedin')}
                  />
                )}
              </Field>
              <Field label="Author X / Twitter" error={errors.author_twitter}>
                {(id) => (
                  <input
                    id={id}
                    maxLength={500}
                    placeholder="@handle or https://x.com/…"
                    className={inputCls}
                    {...bind('author_twitter')}
                  />
                )}
              </Field>
            </div>
          </div>
        </div>

        {/* Case type */}
        <div className={sectionCls}>
          <h2 className="m-0 mb-5 font-serif text-[1.35rem] font-medium tracking-[-0.01em]">
            What kind of case is this?
          </h2>
          <fieldset className="m-0 border-0 p-0">
            <legend className="sr-only">Case type</legend>
            <div className="grid gap-3 sm:grid-cols-2">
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
                  <label
                    key={opt.key}
                    className={cn(
                      'flex cursor-pointer flex-col gap-1 rounded-[4px] border bg-white p-4 transition-colors',
                      selected ? 'border-[#B23A1E] ring-1 ring-[#B23A1E]' : 'border-[#8C8C8C] hover:border-[#1A1A1A]',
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
                    <span className="pl-6 text-[13px] leading-snug text-[#595959]">{opt.description}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
          {errors.claimed_case_type && (
            <p role="alert" className="mt-3 mb-0 text-[13px] text-[#B23A1E]">
              {errors.claimed_case_type}
            </p>
          )}
        </div>

        {/* Claims */}
        <div className={sectionCls}>
          <h2 className="m-0 mb-1 font-serif text-[1.35rem] font-medium tracking-[-0.01em]">Document the claims</h2>
          <p className="mb-5 mt-0 text-[14px] text-[#595959]">
            Separate what was reported from what changed. At least one of these fields is required.
          </p>
          <div className="flex flex-col gap-5">
            {needsWitness && (
              <Field
                label="What was put on the record?"
                required={claimed === 'bearing_witness' || claimed === 'both'}
                error={errors.witness_summary}
              >
                {(id) => (
                  <textarea
                    id={id}
                    rows={4}
                    maxLength={5000}
                    required={claimed === 'bearing_witness' || claimed === 'both'}
                    className={cn(inputCls, 'min-h-[120px] py-3 leading-[1.5]')}
                    {...bind('witness_summary')}
                  />
                )}
              </Field>
            )}
            {needsImpact && (
              <Field
                label="What changed afterward?"
                required={claimed === 'impact' || claimed === 'both'}
                error={errors.impact_summary}
              >
                {(id) => (
                  <textarea
                    id={id}
                    rows={4}
                    maxLength={5000}
                    required={claimed === 'impact' || claimed === 'both'}
                    className={cn(inputCls, 'min-h-[120px] py-3 leading-[1.5]')}
                    {...bind('impact_summary')}
                  />
                )}
              </Field>
            )}
          </div>
        </div>

        {/* Evidence */}
        <div className={sectionCls}>
          <h2 className="m-0 mb-1 font-serif text-[1.35rem] font-medium tracking-[-0.01em]">
            Independent evidence
          </h2>
          <p className="mb-5 mt-0 text-[14px] text-[#595959]">
            Links to official notices, follow-up coverage, court records, or other primary sources that support the
            claims. Strongest for impact cases.
          </p>
          <div className="flex flex-col gap-3">
            {evidenceUrls.map((url, i) => (
              <div key={i} className="flex gap-2">
                <input
                  type="url"
                  maxLength={2000}
                  placeholder="https://"
                  value={url}
                  onChange={(e) => {
                    const next = [...evidenceUrls]
                    next[i] = e.target.value
                    set('evidence_urls', next)
                  }}
                  className={cn(inputCls, 'flex-1')}
                  aria-label={`Evidence URL ${i + 1}`}
                />
                {evidenceUrls.length > 1 && (
                  <button
                    type="button"
                    onClick={() => set('evidence_urls', evidenceUrls.filter((_, j) => j !== i))}
                    className="shrink-0 cursor-pointer rounded-[4px] border border-[#8C8C8C] bg-white px-3 text-[14px]"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            {evidenceUrls.length < 10 && (
              <button
                type="button"
                onClick={() => set('evidence_urls', [...evidenceUrls, ''])}
                className="w-fit cursor-pointer border-0 bg-transparent p-0 text-[14px] font-medium underline"
              >
                Add another link
              </button>
            )}
            {errors.evidence_urls && (
              <p role="alert" className="m-0 text-[13px] text-[#B23A1E]">
                {errors.evidence_urls}
              </p>
            )}
          </div>
        </div>

        <Field label="Anything else we should know?" error={errors.notes}>
          {(id) => (
            <textarea
              id={id}
              rows={3}
              maxLength={5000}
              className={cn(inputCls, 'min-h-[96px] py-3 leading-[1.5]')}
              {...bind('notes')}
            />
          )}
        </Field>

        {formError && (
          <p role="alert" className="m-0 text-[15px] text-[#B23A1E]">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={sending}
            className="cursor-pointer rounded-[4px] border-0 bg-[#B23A1E] px-[22px] py-[14px] font-medium text-white disabled:opacity-60"
          >
            {sending ? 'Sending…' : 'Submit nomination'}
          </button>
          <Link to="/stories" className="text-[15px] underline">
            Browse stories first
          </Link>
        </div>
      </form>
    </Container>
  )
}
