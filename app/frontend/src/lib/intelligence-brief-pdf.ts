import {
  CASE_TYPE_LABELS,
  type AiAnalysis,
  type DueDiligenceAnalysis,
  type ResearchArtifact,
  type Submission,
} from '@/lib/api'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function listBlock(title: string, items: string[], tone: 'default' | 'warn' | 'ask' = 'default'): string {
  if (!items.length) return ''
  const toneClass = tone === 'warn' ? 'warn' : tone === 'ask' ? 'ask' : ''
  return `
    <section class="group ${toneClass}">
      <h3>${escapeHtml(title)}</h3>
      <ul>
        ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
      </ul>
    </section>
  `
}

function diligenceAnalysis(artifact: ResearchArtifact): DueDiligenceAnalysis | null {
  const raw = artifact.meta?.analysis
  if (!raw || typeof raw !== 'object') return null
  return raw as DueDiligenceAnalysis
}

function diligenceBlock(title: string, artifacts: ResearchArtifact[]): string {
  if (!artifacts.length) return ''
  const cards = artifacts
    .map((artifact) => {
      const analysis = diligenceAnalysis(artifact)
      const platform = String(artifact.meta?.platform || analysis?.platform || '')
      const platformLabel = platform
        ? platform === 'x'
          ? 'X'
          : platform.charAt(0).toUpperCase() + platform.slice(1)
        : 'Profile'
      const conf =
        typeof analysis?.identity_confidence === 'number'
          ? ` · Identity ${Math.round(analysis.identity_confidence * 100)}%`
          : ''
      const summary = analysis?.summary || artifact.excerpt || ''
      const affiliation = [analysis?.current_affiliation, analysis?.headline_or_bio].filter(Boolean).join(' · ')
      const credibility = analysis?.credibility_signals ?? []
      const alignment = analysis?.alignment_with_story ?? analysis?.relationship_plausibility ?? []
      const risks = analysis?.conflict_or_risk_flags ?? []
      const followUps = analysis?.follow_up_questions ?? []
      return `
        <article class="diligence">
          <header>
            <strong>${escapeHtml(artifact.source_label || artifact.title)}</strong>
            <span>${escapeHtml(platformLabel)}${escapeHtml(conf)}</span>
          </header>
          ${summary ? `<p class="summary">${escapeHtml(summary)}</p>` : ''}
          ${affiliation ? `<p class="meta">${escapeHtml(affiliation)}</p>` : ''}
          <div class="grid">
            ${listBlock('Credibility', credibility)}
            ${listBlock(analysis?.alignment_with_story ? 'Story alignment' : 'Relationship', alignment)}
            ${listBlock('Risks', risks, 'warn')}
            ${listBlock('Follow-ups', followUps, 'ask')}
          </div>
        </article>
      `
    })
    .join('')
  return `
    <section class="chapter keep">
      <h2>${escapeHtml(title)}</h2>
      ${cards}
    </section>
  `
}

function residueBlock(artifacts: ResearchArtifact[]): string {
  const residue = artifacts.find(
    (a) => a.meta?.stage === 'distillation' && a.meta?.layer === 'residue',
  )
  if (!residue) return ''
  const analysis = (residue.meta?.analysis ?? null) as {
    held?: string[]
    contested?: string[]
    argument?: string
    feeling?: string
    summary?: string
  } | null
  if (residue.status !== 'ready' || !analysis) {
    return `
      <section class="chapter">
        <h2>Distillation</h2>
        <p>${escapeHtml(residue.excerpt || 'The peel did not run.')}</p>
      </section>
    `
  }
  const held = (analysis.held ?? []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')
  const contested = (analysis.contested ?? []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')
  return `
    <section class="chapter keep">
      <h2>Distillation</h2>
      ${analysis.summary ? `<p>${escapeHtml(analysis.summary)}</p>` : ''}
      ${analysis.argument ? `<p><strong>Argument.</strong> ${escapeHtml(analysis.argument)}</p>` : ''}
      ${analysis.feeling ? `<p>Feeling: ${escapeHtml(analysis.feeling)}</p>` : ''}
      ${held ? `<p><strong>Held</strong></p><ul>${held}</ul>` : ''}
      ${contested ? `<p><strong>Contested</strong></p><ul>${contested}</ul>` : ''}
    </section>
  `
}

function sourceBlocks(
  artifacts: ResearchArtifact[],
): string {
  const sourceArtifacts = artifacts.filter(
    (a) => a.meta?.stage !== 'due_diligence' && a.meta?.stage !== 'distillation',
  )
  if (!sourceArtifacts.length) return ''
  const items = sourceArtifacts
    .map((a) => {
      const label = a.title || a.source_label || a.url || 'Source'
      const meta = [a.kind.replace(/_/g, ' '), a.source_label, a.url].filter(Boolean).join(' · ')
      return `<li><strong>${escapeHtml(label)}</strong><span>${escapeHtml(meta)}</span></li>`
    })
    .join('')
  return `
    <section class="chapter">
      <h2>Sources</h2>
      <ul class="sources">${items}</ul>
    </section>
  `
}

export function buildIntelligenceBriefHtml(
  submission: Submission,
  artifacts: ResearchArtifact[],
): string {
  const analysis = submission.ai_analysis as AiAnalysis | null
  const diligence = artifacts.filter((a) => a.meta?.stage === 'due_diligence')
  const authorDiligence = diligence.filter((a) => a.meta?.role === 'author')
  const nominatorDiligence = diligence.filter((a) => a.meta?.role === 'nominator')
  const caseType = analysis?.case_type
    ? CASE_TYPE_LABELS[analysis.case_type] || analysis.case_type
    : '—'
  const confidence =
    typeof analysis?.confidence === 'number' ? `${Math.round(analysis.confidence * 100)}%` : '—'
  const generated = new Date().toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const logoUrl = `${window.location.origin}/logo/jm_colour.png`

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Intelligence Briefing · ${escapeHtml(submission.story_title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet" />
  <style>
    :root {
      --ink: #1a1a1a;
      --muted: #595959;
      --rule: #d6d6d6;
      --warn: #7a4a12;
      --paper: #ffffff;
      --accent: #b23a1e;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--paper);
      color: var(--ink);
      font-family: Inter, system-ui, sans-serif;
      font-size: 12.5px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    /* Standard letter margins (~1" / 25mm). */
    @page {
      size: letter;
      margin: 25mm 22mm 25mm 22mm;
    }
    .page { max-width: 680px; margin: 0 auto; padding: 0; }
    .front {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--rule);
    }
    .brand img { width: 36px; height: 36px; object-fit: contain; }
    .brand .wordmark {
      font-family: Newsreader, Georgia, serif;
      font-size: 22px;
      font-weight: 600;
      letter-spacing: -0.01em;
      margin: 0;
    }
    .eyebrow {
      margin: 16px 0 4px;
      font-size: 10px;
      font-weight: 500;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--muted);
    }
    h1 {
      margin: 0;
      font-family: Newsreader, Georgia, serif;
      font-size: 26px;
      font-weight: 500;
      line-height: 1.15;
      letter-spacing: -0.02em;
    }
    .story-meta {
      margin: 8px 0 0;
      color: var(--muted);
      font-size: 12px;
    }
    .chapter { margin-top: 22px; }
    .chapter.keep { break-inside: avoid; page-break-inside: avoid; }
    .chapter > h2 {
      margin: 0 0 10px;
      font-family: Newsreader, Georgia, serif;
      font-size: 17px;
      font-weight: 600;
      letter-spacing: -0.01em;
      break-after: avoid;
      page-break-after: avoid;
    }
    .assessment-lead {
      margin-top: 18px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .assessment-lead > h2 {
      margin: 0 0 10px;
      font-family: Newsreader, Georgia, serif;
      font-size: 17px;
      font-weight: 600;
      letter-spacing: -0.01em;
    }
    .assessment-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 14px;
      margin-bottom: 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .assessment-bar strong { color: var(--ink); font-weight: 600; }
    .rationale {
      margin: 0;
      font-family: Newsreader, Georgia, serif;
      font-size: 14px;
      line-height: 1.5;
    }
    .assessment-signals { margin-top: 4px; }
    .group { margin-top: 14px; padding-left: 12px; border-left: 2px solid var(--rule); }
    .group.warn { border-left-color: #c98a3a; }
    .group.ask { border-left-color: #9a9a9a; }
    .group h3 {
      margin: 0 0 8px;
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .group ul, .sources { margin: 0; padding: 0; list-style: none; }
    .group li {
      margin: 0 0 8px;
      font-size: 12.5px;
      line-height: 1.45;
      color: #2a2a2a;
    }
    .group.warn li { color: var(--warn); }
    .diligence {
      padding: 14px 0;
      border-bottom: 1px solid var(--rule);
    }
    .diligence:last-child { border-bottom: 0; }
    .diligence header {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 10px;
      align-items: baseline;
    }
    .diligence header strong { font-size: 13px; }
    .diligence header span { color: var(--muted); font-size: 11px; }
    .diligence .summary {
      margin: 10px 0 0;
      font-size: 13px;
      line-height: 1.55;
    }
    .diligence .meta {
      margin: 6px 0 0;
      color: var(--muted);
      font-size: 11.5px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px 18px;
      margin-top: 14px;
    }
    .sources li { margin: 0 0 10px; }
    .sources strong { display: block; font-size: 12.5px; }
    .sources span { display: block; color: var(--muted); font-size: 11px; margin-top: 2px; word-break: break-all; }
    .footer {
      margin-top: 28px;
      padding-top: 12px;
      border-top: 1px solid var(--rule);
      color: var(--muted);
      font-size: 10.5px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .footer .mark { color: var(--accent); font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
    @media print {
      .page { padding: 0; max-width: none; }
      .grid { grid-template-columns: 1fr 1fr; }
      .front, .assessment-lead {
        break-inside: avoid;
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="front">
      <div class="brand">
        <img src="${logoUrl}" alt="Journalism Matters" />
        <p class="wordmark">Journalism Matters</p>
      </div>

      <p class="eyebrow">Intelligence Briefing</p>
      <h1>${escapeHtml(submission.story_title)}</h1>
      <p class="story-meta">
        ${escapeHtml([submission.outlet, submission.country, submission.published_label].filter(Boolean).join(' · '))}
      </p>

      <section class="assessment-lead">
        <h2>Assessment</h2>
        <div class="assessment-bar">
          <span>Case type <strong>${escapeHtml(caseType)}</strong></span>
          <span>Confidence <strong>${escapeHtml(confidence)}</strong></span>
          ${submission.ai_analyzed_at ? `<span>Analysed <strong>${escapeHtml(submission.ai_analyzed_at)}</strong></span>` : ''}
        </div>
        ${
          analysis?.rationale
            ? `<p class="rationale">${escapeHtml(analysis.rationale)}</p>`
            : `<p class="rationale">No rationale returned.</p>`
        }
      </section>
    </div>

    <div class="assessment-signals">
      ${listBlock('Bearing witness', analysis?.bearing_witness_signals ?? [])}
      ${listBlock('Impact signals', analysis?.impact_signals ?? [])}
      ${listBlock('Missing evidence', analysis?.missing_evidence ?? [])}
      ${listBlock('Questions for editors', analysis?.questions_for_editor ?? [], 'ask')}
      ${listBlock('Risk flags', analysis?.risk_flags ?? [], 'warn')}
    </div>

    ${diligenceBlock('Author diligence', authorDiligence)}
    ${diligenceBlock('Nominator diligence', nominatorDiligence)}
    ${residueBlock(artifacts)}
    ${sourceBlocks(artifacts)}

    <footer class="footer">
      <div class="mark">Editorial desk · confidential</div>
      <div>Generated ${escapeHtml(generated)} · ${escapeHtml(submission.uuid || String(submission.id))}</div>
    </footer>
  </div>
</body>
</html>`
}

/** Prints a branded brief via a hidden iframe (no pop-up). Choose “Save as PDF” in the print dialog. */
export async function downloadIntelligenceBriefPdf(
  submission: Submission,
  artifacts: ResearchArtifact[],
): Promise<void> {
  const html = buildIntelligenceBriefHtml(submission, artifacts)
  const iframe = document.createElement('iframe')
  iframe.setAttribute('title', 'Intelligence Brief PDF')
  iframe.setAttribute('aria-hidden', 'true')
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
    opacity: '0',
    pointerEvents: 'none',
  })
  document.body.appendChild(iframe)

  const frameWindow = iframe.contentWindow
  const frameDoc = frameWindow?.document
  if (!frameWindow || !frameDoc) {
    iframe.remove()
    throw new Error('Could not prepare the print view.')
  }

  frameDoc.open()
  frameDoc.write(html)
  frameDoc.close()

  try {
    await new Promise<void>((resolve) => {
      const finish = () => window.setTimeout(() => resolve(), 500)
      if (frameDoc.readyState === 'complete') finish()
      else iframe.addEventListener('load', finish, { once: true })
    })
    frameWindow.focus()
    frameWindow.print()
  } finally {
    // Keep the iframe briefly so the print dialog can finish reading it.
    window.setTimeout(() => iframe.remove(), 60_000)
  }
}
