import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type { ResearchArtifact } from '@/lib/api'
import { cn } from '@/lib/utils'

const LAYERS = ['frame', 'language', 'emotion', 'voices', 'selection', 'house', 'assumptions'] as const

const LAYER_LABEL: Record<string, string> = {
  frame: 'Frame',
  language: 'Language',
  emotion: 'Emotion',
  voices: 'Voices',
  selection: 'Selection',
  house: 'House',
  assumptions: 'Assumptions',
}

type LayerAnalysis = {
  summary?: string
  lines?: { quote?: string; text?: string }[]
  held?: string[]
  contested?: string[]
  argument?: string
  feeling?: string
}

type Token = {
  id: string
  text: string
  layer: string | null
  sentence: number
}

type PeelLayer = {
  id: string
  label: string
  note: string
  tokens: Token[]
}

type Residue = {
  argument: string
  feeling: string
  held: string[]
  contested: string[]
}

type Stage =
  | { type: 'read' }
  | { type: 'mark'; layer: string }
  | { type: 'lift'; layer: string }
  | { type: 'residue' }

const MOVE = { layout: { duration: 0.75, ease: [0.22, 1, 0.36, 1] as const } }

function analysisOf(artifact: ResearchArtifact | undefined): LayerAnalysis | null {
  const raw = artifact?.meta?.analysis
  return raw && typeof raw === 'object' ? (raw as LayerAnalysis) : null
}

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return `${(space > 48 ? cut.slice(0, space) : cut).trim()}…`
}

function bare(word: string): string {
  return word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
}

function findSpan(tokens: Token[], needle: string[]): number {
  if (needle.length < 2 || needle.length > tokens.length) return -1
  for (let i = 0; i <= tokens.length - needle.length; i += 1) {
    let match = true
    for (let j = 0; j < needle.length; j += 1) {
      const token = tokens[i + j]
      if (!needle[j] || token.layer || bare(token.text) !== needle[j]) {
        match = false
        break
      }
    }
    if (match) return i
  }
  return -1
}

function stripCredit(sentence: string): string {
  return sentence.replace(/^.{0,90}?\b(?:Media|Image|Photo\\?:)\s+(?=[A-Z])/, '').trim()
}

function articleSentences(source: string): string[] {
  return source
    .split(/\n+/)
    .flatMap((block) => block.split(/(?<=[.!?])\s+/))
    .map((sentence) => stripCredit(sentence.replace(/\s+/g, ' ').trim()))
    .filter((sentence) => sentence.length > 0 && !/^image:|^photo\b/i.test(sentence))
}

function buildScene(source: string, artifacts: ResearchArtifact[]) {
  const byLayer = new Map(artifacts.map((artifact) => [String(artifact.meta?.layer || ''), artifact]))
  const prepared = LAYERS.map((key) => {
    const analysis = analysisOf(byLayer.get(key))
    const quotes = (analysis?.lines ?? [])
      .map((line) => (line.quote || '').replace(/\s+/g, ' ').trim())
      .filter((quote) => quote.length > 12)
      .slice(0, 4)
    return {
      id: key,
      label: LAYER_LABEL[key],
      note: clip(analysis?.summary || '', 140),
      quotes,
    }
  })
  const pieces = articleSentences(source)
  const tokens: Token[] = []
  pieces.forEach((sentence, sentenceIndex) => {
    sentence.split(/\s+/).forEach((word) => {
      if (!word) return
      tokens.push({
        id: `w${tokens.length}`,
        text: word,
        layer: null,
        sentence: sentenceIndex,
      })
    })
  })

  const claimedSentences = new Set<number>()
  const byScarcity = [...prepared].sort((a, b) => a.quotes.length - b.quotes.length)
  for (const layer of byScarcity) {
    const options = layer.quotes
      .map((quote) => {
        const needle = quote.split(/\s+/).map(bare).filter(Boolean)
        const at = findSpan(tokens, needle)
        if (at < 0 || needle.length < 2) return null
        return { at, needle, sentence: tokens[at].sentence, score: Math.abs(quote.length - 64) }
      })
      .filter((option): option is { at: number; needle: string[]; sentence: number; score: number } =>
        Boolean(option) && !claimedSentences.has(option!.sentence),
      )
      .sort((a, b) => a.score - b.score)
    const pick = options[0]
    if (!pick) continue
    for (let i = 0; i < pick.needle.length; i += 1) tokens[pick.at + i].layer = layer.id
    claimedSentences.add(pick.sentence)
  }

  const layers: PeelLayer[] = prepared
    .map((layer) => ({
      id: layer.id,
      label: layer.label,
      note: layer.note,
      tokens: tokens.filter((token) => token.layer === layer.id),
    }))
    .filter((layer) => layer.tokens.length > 0)

  const residueArtifact = byLayer.get('residue')
  const residueAnalysis = analysisOf(residueArtifact)
  const residue: Residue | null =
    residueArtifact?.status === 'ready' && residueAnalysis?.argument
      ? {
          argument: clip(residueAnalysis.argument, 320),
          feeling: (residueAnalysis.feeling || '').trim(),
          held: (residueAnalysis.held ?? []).map((item) => item.trim()).filter(Boolean).slice(0, 2),
          contested: (residueAnalysis.contested ?? []).map((item) => item.trim()).filter(Boolean).slice(0, 2),
        }
      : null

  const stages: Stage[] = [{ type: 'read' }]
  for (const layer of layers) {
    stages.push({ type: 'mark', layer: layer.id })
    stages.push({ type: 'lift', layer: layer.id })
  }
  stages.push({ type: 'residue' })
  return { tokens, layers, residue, stages }
}

function sentenceParts(tokens: Token[]) {
  const parts: Array<{ kind: 'still'; key: string; text: string } | { kind: 'move'; token: Token }> = []
  let still: Token[] = []
  const flush = () => {
    if (!still.length) return
    parts.push({ kind: 'still', key: still[0].id, text: still.map((token) => token.text).join(' ') })
    still = []
  }
  for (const token of tokens) {
    if (token.layer) {
      flush()
      parts.push({ kind: 'move', token })
    } else {
      still.push(token)
    }
  }
  flush()
  return parts
}

function Word({ token, hot }: { token: Token; hot: boolean }) {
  return (
    <motion.span
      layout
      layoutId={token.id}
      transition={MOVE}
      className={cn(
        'mb-[0.18em] mr-[0.28em] inline-block rounded-sm px-[0.12em] leading-snug',
        hot && 'bg-[#e7c99a]/25 text-white',
      )}
    >
      {token.text}
    </motion.span>
  )
}

export default function DistillationSheet({
  open,
  onOpenChange,
  artifacts,
  sourceText,
  running,
  canRun,
  onRun,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  artifacts: ResearchArtifact[]
  sourceText: string
  running: boolean
  canRun: boolean
  onRun: () => void
}) {
  const signature = `${sourceText.length}:${artifacts.map((artifact) => `${artifact.id}:${artifact.status}`).join('|')}`
  const scene = useMemo(() => buildScene(sourceText, artifacts), [signature])
  const failed = artifacts.find((artifact) => artifact.meta?.layer === 'residue' && artifact.status === 'failed')
  const [step, setStep] = useState(0)
  const [play, setPlay] = useState(0)
  const stage = scene.stages[Math.min(step, scene.stages.length - 1)] || { type: 'read' as const }
  const marking = stage.type === 'mark' ? stage.layer : null
  const lifted = new Set(
    scene.stages
      .slice(0, step + 1)
      .filter((item): item is { type: 'lift'; layer: string } => item.type === 'lift')
      .map((item) => item.layer),
  )
  const showingCore = stage.type === 'residue'
  const visibleTokens = scene.tokens.filter((token) => !token.layer || !lifted.has(token.layer))
  const sentences = [...new Set(visibleTokens.map((token) => token.sentence))]

  function replay() {
    setStep(0)
    setPlay((value) => value + 1)
  }

  useEffect(() => {
    setStep(0)
  }, [signature, open])

  useEffect(() => {
    if (!open || !marking) return
    const node = document.querySelector(`[data-peel-mark="${marking}"]`)
    node?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [open, marking, play])

  useEffect(() => {
    if (!open || running || scene.stages.length < 2) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setStep(scene.stages.length - 1)
      return
    }
    if (step >= scene.stages.length - 1) return
    const current = scene.stages[step]
    const wait = current.type === 'read' ? 2400 : current.type === 'mark' ? 1500 : 1100
    const timer = window.setTimeout(() => setStep((value) => value + 1), wait)
    return () => window.clearTimeout(timer)
  }, [open, running, step, play, signature, scene.stages])

  const activeLayer = scene.layers.find(
    (layer) => layer.id === (stage.type === 'mark' || stage.type === 'lift' ? stage.layer : ''),
  )
  const caption =
    stage.type === 'residue'
      ? 'What remains'
      : stage.type === 'read'
        ? 'The article'
        : stage.type === 'mark'
          ? `${activeLayer?.label || 'Layer'} — these words`
          : `${activeLayer?.label || 'Layer'} lifted off`

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="border-l-0 bg-[#100e0c] text-[#f4efe6] sm:max-w-5xl [&>button]:text-[#f4efe6]/70 [&>button]:hover:bg-white/10 [&>button]:hover:text-[#f4efe6]"
      >
        <SheetHeader className="border-white/10">
          <SheetTitle className="text-[#f7f1e6]">Distillation</SheetTitle>
          <SheetDescription className="text-[#f4efe6]/60">
            {running ? 'Reading the article and peeling it layer by layer.' : caption}
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="flex h-full flex-col overflow-y-auto bg-[#100e0c] px-6 py-6">
          {running && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3">
              <Loader2 className="size-5 animate-spin text-[#f4efe6]" />
              <p className="font-serif text-lg">Peeling the article</p>
            </div>
          )}
          {!running && failed && scene.tokens.length === 0 && (
            <p className="max-w-md text-[14px] leading-relaxed text-[#f4efe6]/80">{failed.excerpt}</p>
          )}
          {!running && !failed && scene.tokens.length === 0 && (
            <p className="max-w-md font-serif text-xl leading-snug text-[#f7f1e6]">
              Distill the article to watch each layer lift off.
            </p>
          )}
          {!running && scene.tokens.length > 0 && (
            <LayoutGroup id={`distill-${play}`}>
              <div className="grid min-h-0 flex-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_17rem]">
                <div className="max-h-[calc(100dvh-11rem)] min-h-[320px] overflow-y-auto pr-2">
                  <AnimatePresence mode="wait">
                    {!showingCore ? (
                      <motion.div
                        key="article"
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.35 }}
                        className="font-serif text-[1.35rem] leading-relaxed text-[#f4efe6]"
                      >
                        {sentences.map((sentence) => {
                          const lineTokens = visibleTokens.filter((token) => token.sentence === sentence)
                          const line = lineTokens.map((token) => token.text).join(' ')
                          const title = sentence === 0 && !/[.!?]$/.test(line)
                          const marked = lineTokens.some((token) => token.layer && token.layer === marking)
                          return (
                            <p
                              key={sentence}
                              data-peel-mark={marked ? marking : undefined}
                              className={title ? 'mb-5 text-[1.7rem] leading-snug' : 'mb-4'}
                            >
                              {sentenceParts(lineTokens).map((part, index, parts) =>
                                part.kind === 'still' ? (
                                  <span key={part.key}>
                                    {part.text}
                                    {index < parts.length - 1 ? ' ' : ''}
                                  </span>
                                ) : (
                                  <Word key={part.token.id} token={part.token} hot={marking === part.token.layer} />
                                ),
                              )}
                            </p>
                          )
                        })}
                      </motion.div>
                    ) : (
                      <motion.div
                        key="core"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <p className="text-[10px] uppercase tracking-[0.22em] text-[#e7c99a]">What remains</p>
                        <p className="mt-4 font-serif text-[1.7rem] leading-snug text-[#f7f1e6]">
                          {scene.residue?.argument || 'The peeled lines are set aside. Nothing further was left to hold.'}
                        </p>
                        {scene.residue?.feeling && (
                          <p className="mt-4 text-[10px] uppercase tracking-[0.18em] text-[#f4efe6]/45">
                            {scene.residue.feeling}
                          </p>
                        )}
                        {scene.residue && (scene.residue.held.length > 0 || scene.residue.contested.length > 0) && (
                          <div className="mt-6 grid gap-6 sm:grid-cols-2">
                            {scene.residue.held.length > 0 && (
                              <div>
                                <p className="text-[10px] uppercase tracking-[0.16em] text-[#f4efe6]/40">Held</p>
                                <ul className="mt-2 space-y-2 text-[13px] leading-relaxed text-[#f4efe6]/75">
                                  {scene.residue.held.map((item) => (
                                    <li key={item}>{item}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {scene.residue.contested.length > 0 && (
                              <div>
                                <p className="text-[10px] uppercase tracking-[0.16em] text-[#f4efe6]/40">Contested</p>
                                <ul className="mt-2 space-y-2 text-[13px] leading-relaxed text-[#f4efe6]/60">
                                  {scene.residue.contested.map((item) => (
                                    <li key={item}>{item}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <aside className="max-h-[calc(100dvh-11rem)] space-y-3 overflow-y-auto lg:sticky lg:top-0 lg:pt-1">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#f4efe6]/40">Lifted off</p>
                  {scene.layers.every((layer) => !lifted.has(layer.id) && marking !== layer.id) && (
                    <p className="text-[13px] leading-relaxed text-[#f4efe6]/35">
                      The article is still whole. Lines that steer it will gather here.
                    </p>
                  )}
                  {scene.layers.map((layer) => {
                    const openLayer = marking === layer.id || lifted.has(layer.id)
                    if (!openLayer) return null
                    return (
                      <motion.div
                        key={layer.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={cn(
                          'rounded-md border bg-[#171410] px-3 py-2.5',
                          marking === layer.id ? 'border-[#e7c99a]/50' : 'border-white/10',
                        )}
                      >
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#e7c99a]">{layer.label}</p>
                        <p className="mt-1.5 font-serif text-[14px] leading-snug text-[#f7f1e6]">
                          {lifted.has(layer.id) &&
                            layer.tokens.map((token) => (
                              <Word key={token.id} token={token} hot={false} />
                            ))}
                        </p>
                        {lifted.has(layer.id) && layer.note && (
                          <p className="mt-2 text-[12px] leading-relaxed text-[#f4efe6]/45">{layer.note}</p>
                        )}
                      </motion.div>
                    )
                  })}
                </aside>
              </div>
            </LayoutGroup>
          )}
          <div className="mt-auto flex justify-end gap-2 pt-6">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="border-white/15 bg-transparent text-[#f4efe6] hover:bg-white/10"
              onClick={replay}
              disabled={!scene.tokens.length || running}
            >
              <RotateCcw className="size-3.5" />
              Replay
            </Button>
            {canRun && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-white/15 bg-transparent text-[#f4efe6] hover:bg-white/10"
                onClick={onRun}
                disabled={running}
              >
                {running ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Run again
              </Button>
            )}
          </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  )
}
