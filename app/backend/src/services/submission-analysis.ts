import { db, type CaseType } from '../db';
import { chatCompletion, llmConfigured } from './llm';

export interface SubmissionAnalysisInput {
  id: number;
  story_title: string;
  story_url: string;
  outlet: string;
  country: string;
  theme: string;
  published_label: string;
  author_name: string;
  author_linkedin: string;
  author_twitter: string;
  submitter_name: string;
  submitter_role: string;
  relationship_to_story: string;
  submitter_linkedin: string;
  submitter_twitter: string;
  claimed_case_type: CaseType;
  witness_summary: string;
  impact_summary: string;
  evidence_urls: string[];
  notes: string;
}

export interface AiAnalysis {
  framework: 'impact_documentation_protocol_v1';
  case_type: CaseType;
  confidence: number;
  rationale: string;
  bearing_witness_signals: string[];
  impact_signals: string[];
  missing_evidence: string[];
  questions_for_editor: string[];
  trust_signals: {
    author_socials_present: boolean;
    submitter_socials_present: boolean;
    evidence_links_count: number;
    notes: string;
  };
  risk_flags: string[];
  editor_checklist_hints: Record<string, string>;
}

const SYSTEM = `You are an editorial research assistant for Journalism Matters, a nonprofit that documents the civic impact of independent public-interest journalism.

Use the Impact Documentation Protocol:

1. BEARING WITNESS — The journalism put something on the record: investigation, undercover work, documents, testimony. This is valuable even when no policy has yet changed.
2. IMPACT — A concrete civic outcome followed: law/policy change, official investigation, resignation/accountability, civic mobilisation, clean-up/remedy, court action, regulatory enforcement.
3. BOTH — Clear documentation AND a documented outcome.
4. UNCLEAR — Claims are vague, evidence thin, or causality overstated.

Rules:
- Do NOT invent facts. Only use the submission text and URLs as claims to evaluate.
- Social profiles (LinkedIn/X) help identity and follow-up; they do NOT prove impact.
- Prefer cautious language on causality: journalism may have contributed; rarely "caused alone".
- Distinguish the nominee's claimed type from your assessed type.
- Return STRICT JSON only.`;

function buildUserPrompt(s: SubmissionAnalysisInput): string {
  return `Analyse this nomination for the editorial desk.

STORY
- Title: ${s.story_title}
- URL: ${s.story_url}
- Outlet: ${s.outlet}
- Country: ${s.country}
- Theme: ${s.theme || '—'}
- Published: ${s.published_label || '—'}
- Author/byline: ${s.author_name || '—'}
- Author LinkedIn: ${s.author_linkedin || '—'}
- Author X/Twitter: ${s.author_twitter || '—'}

NOMINATOR
- Name: ${s.submitter_name}
- Role: ${s.submitter_role || '—'}
- Relationship to story: ${s.relationship_to_story || '—'}
- LinkedIn: ${s.submitter_linkedin || '—'}
- X/Twitter: ${s.submitter_twitter || '—'}
- Claimed case type: ${s.claimed_case_type}

CLAIMS
- Bearing witness / what was documented: ${s.witness_summary || '—'}
- What changed (impact): ${s.impact_summary || '—'}
- Evidence URLs: ${s.evidence_urls.length ? s.evidence_urls.join(' | ') : '—'}
- Extra notes: ${s.notes || '—'}

Return JSON with this shape:
{
  "framework": "impact_documentation_protocol_v1",
  "case_type": "impact" | "bearing_witness" | "both" | "unclear",
  "confidence": 0.0-1.0,
  "rationale": "2-4 sentences for the editor",
  "bearing_witness_signals": ["..."],
  "impact_signals": ["..."],
  "missing_evidence": ["..."],
  "questions_for_editor": ["..."],
  "trust_signals": {
    "author_socials_present": true/false,
    "submitter_socials_present": true/false,
    "evidence_links_count": number,
    "notes": "short note on identity / provenance signals"
  },
  "risk_flags": ["..."],
  "editor_checklist_hints": {
    "author_identity_confirmed": "what to check",
    "outlet_verified": "...",
    "original_reporting_checked": "...",
    "witness_claim_clear": "...",
    "impact_claim_clear": "...",
    "impact_evidence_independent": "...",
    "causality_cautious": "...",
    "ready_to_accept": "..."
  }
}`;
}

function parseAnalysis(raw: string): AiAnalysis {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
  const data = JSON.parse(cleaned) as AiAnalysis;
  const allowed: CaseType[] = ['impact', 'bearing_witness', 'both', 'unclear'];
  if (!allowed.includes(data.case_type)) data.case_type = 'unclear';
  data.confidence = Math.max(0, Math.min(1, Number(data.confidence) || 0));
  data.framework = 'impact_documentation_protocol_v1';
  data.bearing_witness_signals = data.bearing_witness_signals ?? [];
  data.impact_signals = data.impact_signals ?? [];
  data.missing_evidence = data.missing_evidence ?? [];
  data.questions_for_editor = data.questions_for_editor ?? [];
  data.risk_flags = data.risk_flags ?? [];
  data.trust_signals = data.trust_signals ?? {
    author_socials_present: false,
    submitter_socials_present: false,
    evidence_links_count: 0,
    notes: '',
  };
  data.editor_checklist_hints = data.editor_checklist_hints ?? {};
  data.rationale = data.rationale || '';
  return data;
}

/** Run AI analysis and persist on the submission row. Fire-and-forget safe. */
export async function analyzeSubmission(id: number): Promise<void> {
  const row = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id) as
    | (SubmissionAnalysisInput & { evidence_urls: string; ai_status: string })
    | undefined;
  if (!row) return;

  if (!llmConfigured()) {
    db.prepare(
      `UPDATE submissions SET ai_status = 'skipped', ai_analysis = ?, ai_analyzed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`,
    ).run(
      JSON.stringify({
        framework: 'impact_documentation_protocol_v1',
        case_type: row.claimed_case_type || 'unclear',
        confidence: 0,
        rationale: 'AI analysis skipped: no LLM API key configured.',
        bearing_witness_signals: [],
        impact_signals: [],
        missing_evidence: ['Configure LLM_PROVIDER and API key to enable automated assessment.'],
        questions_for_editor: ['Review the nomination manually using the verification checklist.'],
        trust_signals: {
          author_socials_present: Boolean(row.author_linkedin || row.author_twitter),
          submitter_socials_present: Boolean(row.submitter_linkedin || row.submitter_twitter),
          evidence_links_count: safeJsonArray(row.evidence_urls).length,
          notes: 'Manual review required.',
        },
        risk_flags: ['ai_unavailable'],
        editor_checklist_hints: {},
      } satisfies AiAnalysis),
      id,
    );
    return;
  }

  try {
    const input: SubmissionAnalysisInput = {
      ...row,
      evidence_urls: safeJsonArray(row.evidence_urls),
    };
    const raw = await chatCompletion(
      [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: buildUserPrompt(input) },
      ],
      { json: true, temperature: 0.15 },
    );
    const analysis = parseAnalysis(raw);
    // Enrich trust signals from structured fields even if the model misses them.
    analysis.trust_signals.author_socials_present = Boolean(input.author_linkedin || input.author_twitter);
    analysis.trust_signals.submitter_socials_present = Boolean(
      input.submitter_linkedin || input.submitter_twitter,
    );
    analysis.trust_signals.evidence_links_count = input.evidence_urls.length;

    db.prepare(
      `UPDATE submissions
       SET ai_status = 'ready', ai_analysis = ?, ai_analyzed_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`,
    ).run(JSON.stringify(analysis), id);
  } catch (err) {
    console.error('[ai] submission analysis failed', id, err);
    db.prepare(
      `UPDATE submissions
       SET ai_status = 'failed', ai_analysis = ?, ai_analyzed_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      JSON.stringify({
        framework: 'impact_documentation_protocol_v1',
        case_type: 'unclear',
        confidence: 0,
        rationale: err instanceof Error ? err.message : 'Analysis failed',
        bearing_witness_signals: [],
        impact_signals: [],
        missing_evidence: [],
        questions_for_editor: ['Retry AI analysis or review manually.'],
        trust_signals: {
          author_socials_present: false,
          submitter_socials_present: false,
          evidence_links_count: 0,
          notes: '',
        },
        risk_flags: ['ai_failed'],
        editor_checklist_hints: {},
      } satisfies AiAnalysis),
      id,
    );
  }
}

function safeJsonArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function queueAnalyzeSubmission(id: number): void {
  setTimeout(() => {
    void analyzeSubmission(id);
  }, 0);
}
