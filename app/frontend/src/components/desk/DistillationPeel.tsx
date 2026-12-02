import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import type { ResearchArtifact } from '@/lib/api'
import { cn } from '@/lib/utils'

const LAYER_ORDER = [
  'frame',
  'language',
  'emotion',
  'voices',
  'selection',
  'house',
  'assumptions',
] as const

const LAYER_LABEL: Record<string, string> = {
  frame: 'Frame',
  language: 'Language',
  emotion: 'Emotion',
  voices: 'Voices',
  selection: 'Selection',
  house: 'House',
  assumptions: 'Assumptions',
}

const FEELING_WASH: Record<string, string> = {
  anger: 'bg-[#B23A1E]/10',
  fear: 'bg-slate-400/15',
  pity: 'bg-amber-900/10',
  disgust: 'bg-lime-900/10',
  pride: 'bg-ink-800/10',
  hope: 'bg-emerald-900/10',
  flat: 'bg-transparent',
}

type LayerAnalysis = {
  summary?: string
  lines?: { text?: string; quote?: string }[]
  feeling?: string
  whose?: string
  where?: string
  substitute?: string
  held?: string[]
  contested?: string[]
  argument?: string
  house_line?: string
  competing_reading?: string
}

function analysisOf(artifact: ResearchArtifact | undefined): LayerAnalysis | null {
  const raw = artifact?.meta?.analysis
  return raw && typeof raw === 'object' ? (raw as LayerAnalysis) : null
}

export function DistillationPeel({
  artifacts,
  canEdit,
  challenging,
  onChallenge,
}: {
  artifacts: ResearchArtifact[]
  canEdit: boolean
  challenging: boolean
  onChallenge: (note: string) => Promise<void>
}) {
  const layers = useMemo(
    () =>
      LAYER_ORDER.map((key) => artifacts.find((a) => a.meta?.layer === key)).filter(
        (a): a is ResearchArtifact => Boolean(a),
      ),
    [artifacts],
  )
  const residue = artifacts.find((a) => a.meta?.layer === 'residue')
  const residueAnalysis = analysisOf(residue)
  const [peeled, setPeeled] = useState(0)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPeeled(0)
    if (!layers.length) return
    let step = 0
    const timer = window.setInterval(() => {
      step += 1
      setPeeled(step)
      if (step >= layers.length) window.clearInterval(timer)
    }, 680)
    return () => window.clearInterval(timer)
  }, [layers.length, residue?.id])

  async function submitChallenge() {
    const text = note.trim()
    if (text.length < 3) return
    setError(null)
    try {
      await onChallenge(text)
      setNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revise the residue')
    }
  }

  if (!artifacts.length) {
    return (
      <p className="text-[12px] text-muted-foreground">
        The peel runs with research, after the original article has been read.
      </p>
    )
  }

  if (!layers.length && residue?.status === 'failed') {
    return <p className="text-[13px] leading-relaxed text-foreground/80">{residue.excerpt}</p>
  }

  const feeling = residueAnalysis?.feeling || ''
  const done = peeled >= layers.length

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        {layers.map((artifact, index) => {
          const key = String(artifact.meta?.layer || index)
          const lifted = index < peeled
          const body = analysisOf(artifact)
          const wash = key === 'emotion' ? FEELING_WASH[body?.feeling || ''] || '' : ''
          return (
            <div key={artifact.id}>
              <AnimatePresence initial={false}>
                {!lifted && (
                  <motion.div
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className={cn(
                      'rounded-md border border-border bg-[#f7f4ef] px-3 py-2 shadow-sm',
                      wash,
                    )}
                  >
                    <p className="font-serif text-[15px] text-foreground">{LAYER_LABEL[key] || key}</p>
                  </motion.div>
                )}
              </AnimatePresence>
              {lifted && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.35 }}
                  className="px-1 py-1 text-[12px] leading-relaxed text-muted-foreground"
                >
                  <span className="font-medium text-foreground/80">{LAYER_LABEL[key] || key}. </span>
                  {body?.summary || artifact.excerpt}
                </motion.p>
              )}
            </div>
          )
        })}
      </div>

      <AnimatePresence>
        {done && residue && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-lg border border-ink-800/15 bg-card px-3 py-3"
          >
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-serif text-[16px]">Residue</p>
              {feeling && (
                <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{feeling}</p>
              )}
            </div>
            {residue.status !== 'ready' || !residueAnalysis ? (
              <p className="mt-2 text-[13px] leading-relaxed">{residue.excerpt}</p>
            ) : (
              <div className="mt-2 space-y-2 text-[13px] leading-relaxed">
                {residueAnalysis.argument && <p>{residueAnalysis.argument}</p>}
                {!!residueAnalysis.held?.length && (
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">Held</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {residueAnalysis.held.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {!!residueAnalysis.contested?.length && (
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                      Contested
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {residueAnalysis.contested.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {canEdit && residue.status === 'ready' && (
              <div className="mt-3 space-y-2 border-t border-border pt-3">
                <Textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Challenge a line in the residue"
                  className="min-h-16 text-[13px]"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={challenging || note.trim().length < 3}
                  onClick={() => void submitChallenge()}
                >
                  {challenging ? <Loader2 className="size-3.5 animate-spin" /> : null}
                  Revise residue
                </Button>
                {error && <p className="text-[12px] text-destructive">{error}</p>}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
