import { useEffect, useMemo, useRef, useState } from 'react'
import { ImagePlus, Loader2, Trash2 } from 'lucide-react'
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
import StoryImage from '@/components/site/StoryImage'
import { useFetch } from '@/hooks/use-fetch'
import { StoryStatusBadge } from '@/components/desk/StatusBadge'
import { fileToStoryImageDataUrl } from '@/lib/avatar'
import { publicApi, type StoryDetail, type StoryPatch, type StoryStatus } from '@/lib/api'
import { COUNTRIES } from '@/lib/countries'

const REGIONS = [
  'Europe',
  'North America',
  'Latin America',
  'Africa',
  'Asia',
  'Middle East',
  'Oceania',
  'Global',
] as const

type FormState = {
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
  hero_alt: string
  hero_caption: string
  bearing_witness: string
  what_changed: string
  what_changed_note: string
  why_it_mattered: string
  quote_text: string
  quote_attribution: string
  newsroom_today: string
  original_url: string
  secondary_link_label: string
  secondary_link_url: string
  support_label: string
  support_url: string
}

function paragraphsToText(items: string[] | undefined): string {
  return (items || []).map((p) => p.trim()).filter(Boolean).join('\n\n')
}

function textToParagraphs(value: string): string[] {
  return value
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
}

function whatChangedToText(items: { title: string; text: string }[] | undefined): string {
  return (items || [])
    .map((item) => {
      const title = (item.title || '').trim()
      const text = (item.text || '').trim()
      if (!title && !text) return ''
      return `${title} :: ${text}`.trim()
    })
    .filter(Boolean)
    .join('\n')
}

function textToWhatChanged(value: string): { title: string; text: string }[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const sep = line.indexOf(' :: ')
      if (sep === -1) return { title: 'What changed', text: line }
      return {
        title: line.slice(0, sep).trim() || 'What changed',
        text: line.slice(sep + 4).trim(),
      }
    })
    .filter((item) => item.title || item.text)
}

function fromStory(story: StoryDetail): FormState {
  return {
    title: story.title || '',
    lede: story.lede || '',
    theme: story.theme || '',
    country: story.country || '',
    region: story.region || '',
    year_label: story.year_label || '',
    outlet: story.outlet || '',
    outlet_type: story.outlet_type || '',
    published_label: story.published_label || '',
    method: story.method || '',
    impact_type: story.impact_type || '',
    impact_summary: story.impact_summary || '',
    byline: story.byline || '',
    hero_alt: story.hero_alt || '',
    hero_caption: story.hero_caption || '',
    bearing_witness: paragraphsToText(story.bearing_witness),
    what_changed: whatChangedToText(story.what_changed),
    what_changed_note: story.what_changed_note || '',
    why_it_mattered: paragraphsToText(story.why_it_mattered),
    quote_text: story.quote_text || '',
    quote_attribution: story.quote_attribution || '',
    newsroom_today: story.newsroom_today || '',
    original_url: story.original_url || '',
    secondary_link_label: story.secondary_link_label || '',
    secondary_link_url: story.secondary_link_url || '',
    support_label: story.support_label || '',
    support_url: story.support_url || '',
  }
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-[12px] text-muted-foreground">
        {label}
      </Label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function StoryDraftSheet({
  open,
  onOpenChange,
  story,
  busy,
  error,
  onSave,
  onPublish,
  onDelete,
  publishLocked = false,
  canEditImage = false,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  story: StoryDetail | null
  busy: boolean
  error: string | null
  onSave: (patch: StoryPatch) => Promise<void> | void
  onPublish: (status: StoryStatus, patch?: StoryPatch) => Promise<void> | void
  onDelete?: () => Promise<void> | void
  /** Once published from the submission desk, block publish/unpublish here. */
  publishLocked?: boolean
  /** Admin-only hero image upload / replace. */
  canEditImage?: boolean
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [form, setForm] = useState<FormState | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageDirty, setImageDirty] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const themes = useFetch((s) => publicApi.themes(s), [])

  useEffect(() => {
    if (open && story) {
      setForm(fromStory(story))
      setImagePreview(story.hero_image)
      setImageDirty(false)
      setImageError(null)
    }
    if (!open) {
      setForm(null)
      setImagePreview(null)
      setImageDirty(false)
      setImageError(null)
      setConfirmDelete(false)
    }
  }, [open, story])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f))

  async function onPickImage(file: File | null) {
    if (!file || !canEditImage) return
    setImageError(null)
    try {
      const dataUrl = await fileToStoryImageDataUrl(file)
      setImagePreview(dataUrl)
      setImageDirty(true)
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Could not process image')
    }
  }

  const dirtyPatch = useMemo(() => {
    if (!story || !form) return {} as StoryPatch
    const original = fromStory(story)
    const patch: StoryPatch = {}

    const scalarKeys: (keyof FormState)[] = [
      'title',
      'lede',
      'theme',
      'country',
      'region',
      'year_label',
      'outlet',
      'outlet_type',
      'published_label',
      'method',
      'impact_type',
      'impact_summary',
      'byline',
      'what_changed_note',
      'quote_text',
      'quote_attribution',
      'newsroom_today',
      'original_url',
      'secondary_link_label',
      'secondary_link_url',
      'support_label',
      'support_url',
    ]
    for (const key of scalarKeys) {
      if (form[key] !== original[key]) {
        ;(patch as Record<string, string>)[key] = form[key]
      }
    }

    if (canEditImage) {
      if (form.hero_alt !== original.hero_alt) patch.hero_alt = form.hero_alt
      if (form.hero_caption !== original.hero_caption) patch.hero_caption = form.hero_caption
      if (imageDirty && imagePreview?.startsWith('data:')) {
        patch.hero_image_data_url = imagePreview
      }
    }

    const witness = textToParagraphs(form.bearing_witness)
    if (paragraphsToText(witness) !== paragraphsToText(story.bearing_witness)) {
      patch.bearing_witness = witness
    }
    const why = textToParagraphs(form.why_it_mattered)
    if (paragraphsToText(why) !== paragraphsToText(story.why_it_mattered)) {
      patch.why_it_mattered = why
    }
    const changed = textToWhatChanged(form.what_changed)
    if (whatChangedToText(changed) !== whatChangedToText(story.what_changed)) {
      patch.what_changed = changed
    }

    return patch
  }, [form, story, canEditImage, imageDirty, imagePreview])

  const canSave = Object.keys(dirtyPatch).length > 0 && !busy && !!form
  const isPublished = story?.status === 'published'

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-2xl">
        <SheetHeader>
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle>Draft story</SheetTitle>
            {story && <StoryStatusBadge status={story.status} />}
          </div>
          <SheetDescription>
            {publishLocked
              ? 'This story is live. Edit content here, or manage publish status in Desk Stories. Deleting it unlocks Draft Story again.'
              : 'Review the AI draft, edit in Journalism Matters voice, then publish the story when ready. The nomination stays Accepted.'}
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          {!form || !story ? (
            <div className="flex items-center gap-2 py-8 text-[13px] text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Loading draft…
            </div>
          ) : (
            <form
              className="space-y-6 pb-8"
              onSubmit={(e) => {
                e.preventDefault()
                if (!canSave) return
                void onSave(dirtyPatch)
              }}
            >
              {canEditImage && (
                <section className="space-y-3">
                  <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                    Hero image
                  </h3>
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
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    className="group relative block w-full overflow-hidden rounded-lg border border-border text-left outline-none transition-opacity disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring/30"
                    aria-label="Change hero image"
                    title="Click to change image"
                  >
                    <StoryImage
                      src={imagePreview}
                      alt={form.hero_alt || story.title}
                      fallbackKey={story.slug || story.id}
                      className="rounded-none"
                    />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink-950/0 transition-colors group-hover:bg-ink-950/35">
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-card/95 px-2.5 py-1.5 text-[12px] font-medium text-foreground opacity-0 shadow-paper transition-opacity group-hover:opacity-100">
                        <ImagePlus className="size-3.5" />
                        Change image
                      </span>
                    </span>
                  </button>
                  {imageError && (
                    <p role="alert" className="text-[12px] text-destructive">
                      {imageError}
                    </p>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Alt text" htmlFor="draft-hero-alt">
                      <Input
                        id="draft-hero-alt"
                        value={form.hero_alt}
                        onChange={(e) => set('hero_alt', e.target.value)}
                        disabled={busy}
                      />
                    </Field>
                    <Field label="Caption" htmlFor="draft-hero-caption">
                      <Input
                        id="draft-hero-caption"
                        value={form.hero_caption}
                        onChange={(e) => set('hero_caption', e.target.value)}
                        disabled={busy}
                      />
                    </Field>
                  </div>
                </section>
              )}

              <section className="space-y-3">
                <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  Header
                </h3>
                <Field label="Title" htmlFor="draft-title">
                  <Input
                    id="draft-title"
                    value={form.title}
                    onChange={(e) => set('title', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="Lede" htmlFor="draft-lede">
                  <Textarea
                    id="draft-lede"
                    rows={3}
                    value={form.lede}
                    onChange={(e) => set('lede', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Theme">
                    <Select
                      value={form.theme || undefined}
                      onValueChange={(v) => set('theme', v)}
                      disabled={busy}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Theme" />
                      </SelectTrigger>
                      <SelectContent>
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
                  <Field label="Year" htmlFor="draft-year">
                    <Input
                      id="draft-year"
                      value={form.year_label}
                      onChange={(e) => set('year_label', e.target.value)}
                      disabled={busy}
                    />
                  </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Country">
                    <Select
                      value={form.country || undefined}
                      onValueChange={(v) => set('country', v)}
                      disabled={busy}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Country" />
                      </SelectTrigger>
                      <SelectContent>
                        {COUNTRIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                        {form.country && !COUNTRIES.includes(form.country) && (
                          <SelectItem value={form.country}>{form.country}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Region">
                    <Select
                      value={form.region || undefined}
                      onValueChange={(v) => set('region', v)}
                      disabled={busy}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Region" />
                      </SelectTrigger>
                      <SelectContent>
                        {REGIONS.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                        {form.region && !(REGIONS as readonly string[]).includes(form.region) && (
                          <SelectItem value={form.region}>{form.region}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  Outlet & impact
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Outlet" htmlFor="draft-outlet">
                    <Input
                      id="draft-outlet"
                      value={form.outlet}
                      onChange={(e) => set('outlet', e.target.value)}
                      disabled={busy}
                    />
                  </Field>
                  <Field label="Outlet type" htmlFor="draft-outlet-type">
                    <Input
                      id="draft-outlet-type"
                      value={form.outlet_type}
                      onChange={(e) => set('outlet_type', e.target.value)}
                      disabled={busy}
                    />
                  </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Published" htmlFor="draft-published">
                    <Input
                      id="draft-published"
                      value={form.published_label}
                      onChange={(e) => set('published_label', e.target.value)}
                      disabled={busy}
                    />
                  </Field>
                  <Field label="Method" htmlFor="draft-method">
                    <Input
                      id="draft-method"
                      value={form.method}
                      onChange={(e) => set('method', e.target.value)}
                      disabled={busy}
                    />
                  </Field>
                </div>
                <Field label="Byline" htmlFor="draft-byline">
                  <Input
                    id="draft-byline"
                    value={form.byline}
                    onChange={(e) => set('byline', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="Impact type" htmlFor="draft-impact-type">
                  <Input
                    id="draft-impact-type"
                    value={form.impact_type}
                    onChange={(e) => set('impact_type', e.target.value)}
                    disabled={busy}
                    placeholder="Policy reform · Investigation"
                  />
                </Field>
                <Field label="Impact summary" htmlFor="draft-impact-summary">
                  <Textarea
                    id="draft-impact-summary"
                    rows={2}
                    value={form.impact_summary}
                    onChange={(e) => set('impact_summary', e.target.value)}
                    disabled={busy}
                  />
                </Field>
              </section>

              <section className="space-y-3">
                <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  Body
                </h3>
                <Field
                  label="Bearing witness"
                  htmlFor="draft-witness"
                  hint="Separate paragraphs with a blank line."
                >
                  <Textarea
                    id="draft-witness"
                    rows={8}
                    value={form.bearing_witness}
                    onChange={(e) => set('bearing_witness', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field
                  label="What changed"
                  htmlFor="draft-changed"
                  hint="One outcome per line: Title :: Evidence sentence."
                >
                  <Textarea
                    id="draft-changed"
                    rows={5}
                    value={form.what_changed}
                    onChange={(e) => set('what_changed', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="What changed note" htmlFor="draft-changed-note">
                  <Textarea
                    id="draft-changed-note"
                    rows={2}
                    value={form.what_changed_note}
                    onChange={(e) => set('what_changed_note', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field
                  label="Why it mattered"
                  htmlFor="draft-why"
                  hint="Separate paragraphs with a blank line."
                >
                  <Textarea
                    id="draft-why"
                    rows={5}
                    value={form.why_it_mattered}
                    onChange={(e) => set('why_it_mattered', e.target.value)}
                    disabled={busy}
                  />
                </Field>
              </section>

              <section className="space-y-3">
                <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  Quote & links
                </h3>
                <Field label="Quote" htmlFor="draft-quote">
                  <Textarea
                    id="draft-quote"
                    rows={3}
                    value={form.quote_text}
                    onChange={(e) => set('quote_text', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="Quote attribution" htmlFor="draft-quote-attr">
                  <Input
                    id="draft-quote-attr"
                    value={form.quote_attribution}
                    onChange={(e) => set('quote_attribution', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="Newsroom today" htmlFor="draft-newsroom">
                  <Textarea
                    id="draft-newsroom"
                    rows={2}
                    value={form.newsroom_today}
                    onChange={(e) => set('newsroom_today', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <Field label="Original URL" htmlFor="draft-url">
                  <Input
                    id="draft-url"
                    value={form.original_url}
                    onChange={(e) => set('original_url', e.target.value)}
                    disabled={busy}
                  />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Secondary link label" htmlFor="draft-sec-label">
                    <Input
                      id="draft-sec-label"
                      value={form.secondary_link_label}
                      onChange={(e) => set('secondary_link_label', e.target.value)}
                      disabled={busy}
                    />
                  </Field>
                  <Field label="Secondary link URL" htmlFor="draft-sec-url">
                    <Input
                      id="draft-sec-url"
                      value={form.secondary_link_url}
                      onChange={(e) => set('secondary_link_url', e.target.value)}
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

              <div className="sticky bottom-0 -mx-1 space-y-2 border-t border-border bg-background/95 px-1 py-3 backdrop-blur">
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" variant="outline" disabled={!canSave || busy}>
                    {busy ? <Loader2 className="animate-spin" /> : null}
                    Save edits
                  </Button>
                  {publishLocked ? (
                    <Button type="button" variant="secondary" disabled>
                      Published
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant={isPublished ? 'secondary' : 'default'}
                      disabled={busy}
                      onClick={() =>
                        void onPublish(
                          isPublished ? 'draft' : 'published',
                          canSave ? dirtyPatch : undefined,
                        )
                      }
                    >
                      {busy ? <Loader2 className="animate-spin" /> : null}
                      {isPublished ? 'Unpublish' : 'Publish story'}
                    </Button>
                  )}
                  {onDelete && (
                    <Button
                      type="button"
                      variant="outline"
                      className="text-destructive hover:text-destructive"
                      disabled={busy}
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="size-3.5" />
                      Delete story
                    </Button>
                  )}
                  {story.slug && (
                    <a
                      href={`/stories/${story.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto inline-flex items-center text-[12px] text-muted-foreground underline decoration-border-strong underline-offset-4 hover:text-foreground"
                    >
                      /stories/{story.slug}
                    </a>
                  )}
                </div>
                {confirmDelete && onDelete && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5">
                    <p className="text-[12px] leading-snug text-foreground">
                      Deactivate this story? It leaves the public site and unlocks this nomination so you can draft
                      and publish again.
                    </p>
                    <div className="mt-2 flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={busy}
                        onClick={() => void onDelete()}
                      >
                        {busy ? <Loader2 className="animate-spin" /> : null}
                        Deactivate
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setConfirmDelete(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </form>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  )
}
