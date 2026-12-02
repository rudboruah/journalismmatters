import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import type { ResearchArtifact } from '@/lib/api'

type LayerAnalysis = {
  feeling?: string
  held?: string[]
  contested?: string[]
  argument?: string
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
  const residue = artifacts.find((artifact) => artifact.meta?.layer === 'residue')
  const residueAnalysis = analysisOf(residue)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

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

  if (!residue || residue.status !== 'ready' || !residueAnalysis) {
    return (
      <p className="text-[13px] leading-relaxed text-foreground/80">
        {residue?.status === 'failed' ? residue.excerpt : 'Residue is not ready yet.'}
      </p>
    )
  }

  return (
    <div className="space-y-3 text-[13px] leading-relaxed">
      {residueAnalysis.feeling && (
        <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{residueAnalysis.feeling}</p>
      )}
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
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">Contested</p>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {residueAnalysis.contested.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
      {canEdit && (
        <div className="space-y-2 border-t border-border pt-3">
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
    </div>
  )
}
