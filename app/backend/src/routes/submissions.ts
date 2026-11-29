import { Router } from 'express';
import { z } from 'zod';
import {
  CASE_TYPES,
  db,
  EDITORIAL_SEAL_ROLES,
  RELATIONSHIPS,
  SUBMISSION_STATUSES,
  VERIFICATION_CHECKS,
  type CaseType,
  type SubmissionStatus,
} from '../db';
import { requireAuth, requirePage, requireRole } from '../middleware/auth';
import { HttpError, parse, parseId } from '../middleware/errors';
import { analyzeSubmission, queueAnalyzeSubmission } from '../services/submission-analysis';

const router = Router();

const escapeLike = (s: string): string => s.replace(/[\\%_]/g, (c) => `\\${c}`);

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .default('')
  .transform((v) => v ?? '')
  .refine((v) => !v || /^https?:\/\//i.test(v) || v.startsWith('@') || !/\s/.test(v), {
    message: 'Use a URL, @handle, or leave blank',
  });

function parseJsonField<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value !== 'string') return value as T;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function shapeSubmission(row: Record<string, unknown>) {
  return {
    ...row,
    evidence_urls: parseJsonField<string[]>(row.evidence_urls, []),
    ai_analysis: parseJsonField<Record<string, unknown> | null>(row.ai_analysis, null),
    verification_checklist: parseJsonField<Record<string, boolean>>(row.verification_checklist, {}),
  };
}

// ---------------------------------------------------------------------------
// Public: submit a story (Impact Documentation Protocol form)
// ---------------------------------------------------------------------------

const createSchema = z.object({
  submitter_name: z.string().trim().min(1).max(200),
  submitter_email: z.string().trim().email().max(254),
  submitter_role: z.string().trim().max(200).optional().default(''),
  relationship_to_story: z.enum(RELATIONSHIPS).or(z.literal('')).optional().default(''),
  submitter_linkedin: optionalUrl,
  submitter_twitter: optionalUrl,
  outlet: z.string().trim().min(1).max(200),
  country: z.string().trim().min(1).max(100),
  story_title: z.string().trim().min(1).max(300),
  story_url: z.string().trim().url().max(2000),
  theme: z.string().trim().max(100).optional().default(''),
  published_label: z.string().trim().max(200).optional().default(''),
  author_name: z.string().trim().max(300).optional().default(''),
  author_linkedin: optionalUrl,
  author_twitter: optionalUrl,
  claimed_case_type: z.enum(CASE_TYPES).optional().default('unclear'),
  witness_summary: z.string().trim().max(5000).optional().default(''),
  impact_summary: z.string().trim().max(5000).optional().default(''),
  evidence_urls: z.array(z.string().trim().url().max(2000)).max(10).optional().default([]),
  notes: z.string().trim().max(5000).optional().default(''),
}).superRefine((data, ctx) => {
  if (!data.witness_summary && !data.impact_summary) {
    ctx.addIssue({
      code: 'custom',
      message: 'Describe what was documented, what changed, or both',
      path: ['impact_summary'],
    });
  }
  if ((data.claimed_case_type === 'impact' || data.claimed_case_type === 'both') && !data.impact_summary) {
    ctx.addIssue({
      code: 'custom',
      message: 'Impact cases need a clear statement of what changed',
      path: ['impact_summary'],
    });
  }
  if (
    (data.claimed_case_type === 'bearing_witness' || data.claimed_case_type === 'both') &&
    !data.witness_summary
  ) {
    ctx.addIssue({
      code: 'custom',
      message: 'Bearing-witness cases need a clear statement of what was documented',
      path: ['witness_summary'],
    });
  }
});

router.get('/submissions/meta', (_req, res) => {
  res.json({
    case_types: CASE_TYPES.map((key) => ({
      key,
      label:
        key === 'bearing_witness'
          ? 'Bearing witness'
          : key === 'both'
            ? 'Both'
            : key === 'impact'
              ? 'Impact'
              : 'Not sure yet',
      description:
        key === 'impact'
          ? 'Reporting led to a concrete civic outcome (policy, accountability, mobilisation, remedy).'
          : key === 'bearing_witness'
            ? 'The journalism put something important on the record, even if outcomes are still unfolding.'
            : key === 'both'
              ? 'Clear documentation and a documented civic outcome.'
              : 'You are not sure yet — editors and AI will help classify.',
    })),
    relationships: RELATIONSHIPS.map((key) => ({
      key,
      label: {
        reporter: 'Reporter / author',
        editor: 'Editor',
        outlet_staff: 'Other newsroom staff',
        reader: 'Reader / member of the public',
        subject_or_source: 'Source or person featured',
        other: 'Other',
      }[key],
    })),
    verification_checks: VERIFICATION_CHECKS,
    editorial_seal_roles: EDITORIAL_SEAL_ROLES,
    framework: {
      name: 'Impact Documentation Protocol',
      version: 'v1',
      summary:
        'Separate what the journalism documented (bearing witness) from what changed afterward (impact), then verify with independent evidence and careful causality.',
    },
  });
});

router.post('/submissions', (req, res) => {
  const data = parse(createSchema, req.body);
  const info = db
    .prepare(
      `INSERT INTO submissions (
         submitter_name, submitter_email, submitter_role, relationship_to_story,
         submitter_linkedin, submitter_twitter,
         outlet, country, story_title, story_url, theme, published_label,
         author_name, author_linkedin, author_twitter,
         claimed_case_type, witness_summary, impact_summary, evidence_urls, notes,
         ai_status
       ) VALUES (
         @submitter_name, @submitter_email, @submitter_role, @relationship_to_story,
         @submitter_linkedin, @submitter_twitter,
         @outlet, @country, @story_title, @story_url, @theme, @published_label,
         @author_name, @author_linkedin, @author_twitter,
         @claimed_case_type, @witness_summary, @impact_summary, @evidence_urls, @notes,
         'pending'
       )`,
    )
    .run({
      ...data,
      evidence_urls: JSON.stringify(data.evidence_urls),
    });

  const id = Number(info.lastInsertRowid);
  queueAnalyzeSubmission(id);
  res.status(201).json({ ok: true, id, ai_status: 'pending' });
});

// ---------------------------------------------------------------------------
// Desk (authenticated)
// ---------------------------------------------------------------------------

const SUBMISSION_SELECT = `
  SELECT s.*, u.name AS assigned_to_name, sealer.name AS sealed_by_name,
         (SELECT COUNT(*) FROM submission_notes n WHERE n.submission_id = s.id) AS notes_count
  FROM submissions s
  LEFT JOIN users u ON u.id = s.assigned_to
  LEFT JOIN users sealer ON sealer.id = s.sealed_by`;

router.use('/desk/submissions', requireAuth, requirePage('submissions'));
router.use('/desk/users', requireAuth);

const listSchema = z.object({
  status: z.string().trim().optional(),
  q: z.string().trim().optional(),
  assigned_to: z.string().trim().optional(),
  theme: z.string().trim().optional(),
  case_type: z.enum(CASE_TYPES).optional(),
  sort: z.enum(['newest', 'oldest']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
});

router.get('/desk/submissions', (req, res) => {
  const query = parse(listSchema, req.query);
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (query.status && !/^all$/i.test(query.status)) {
    const statuses = query.status.split(',').map((s) => s.trim());
    const bad = statuses.find((s) => !(SUBMISSION_STATUSES as readonly string[]).includes(s));
    if (bad) throw new HttpError(400, 'Validation failed', { status: `Unknown status "${bad}"` });
    where.push(`s.status IN (${statuses.map(() => '?').join(',')})`);
    params.push(...statuses);
  }
  if (query.assigned_to) {
    if (query.assigned_to === 'unassigned') {
      where.push('s.assigned_to IS NULL');
    } else if (query.assigned_to === 'me') {
      where.push('s.assigned_to = ?');
      params.push(req.user!.id);
    } else {
      const id = Number(query.assigned_to);
      if (!Number.isInteger(id)) throw new HttpError(400, 'Validation failed', { assigned_to: 'Invalid assignee' });
      where.push('s.assigned_to = ?');
      params.push(id);
    }
  }
  if (query.theme) {
    where.push('s.theme = ?');
    params.push(query.theme);
  }
  if (query.case_type) {
    where.push('(COALESCE(s.editor_case_type, s.claimed_case_type, json_extract(s.ai_analysis, \'$.case_type\')) = ?)');
    params.push(query.case_type);
  }
  if (query.q) {
    where.push(
      `(s.story_title LIKE ? ESCAPE '\\' OR s.outlet LIKE ? ESCAPE '\\' OR s.country LIKE ? ESCAPE '\\' OR s.author_name LIKE ? ESCAPE '\\')`,
    );
    const like = `%${escapeLike(query.q)}%`;
    params.push(like, like, like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (db.prepare(`SELECT COUNT(*) AS c FROM submissions s ${whereSql}`).get(...params) as { c: number }).c;
  const order = query.sort === 'oldest' ? 'ASC' : 'DESC';
  const rows = db
    .prepare(`${SUBMISSION_SELECT} ${whereSql} ORDER BY s.created_at ${order}, s.id ${order} LIMIT ? OFFSET ?`)
    .all(...params, query.limit, (query.page - 1) * query.limit) as Record<string, unknown>[];

  res.json({
    total,
    page: query.page,
    limit: query.limit,
    submissions: rows.map(shapeSubmission),
  });
});

router.get('/desk/users', (_req, res) => {
  const users = db
    .prepare(
      `SELECT id, name, email, role FROM users
       WHERE role IN ('admin','editor') AND active = 1
       ORDER BY name`,
    )
    .all();
  res.json({ users });
});

function loadSubmission(id: number) {
  const row = db.prepare(`${SUBMISSION_SELECT} WHERE s.id = ?`).get(id) as Record<string, unknown> | undefined;
  if (!row) throw new HttpError(404, 'Submission not found');
  const notes = db
    .prepare(
      `SELECT n.id, n.submission_id, n.user_id, u.name AS user_name, n.body, n.created_at
       FROM submission_notes n JOIN users u ON u.id = n.user_id
       WHERE n.submission_id = ? ORDER BY n.created_at ASC, n.id ASC`,
    )
    .all(id);
  return {
    submission: shapeSubmission(row),
    notes,
    verification_checks: VERIFICATION_CHECKS,
    case_types: CASE_TYPES,
    editorial_seal_roles: EDITORIAL_SEAL_ROLES,
  };
}

router.get('/desk/submissions/:id', (req, res) => {
  res.json(loadSubmission(parseId(req.params.id)));
});

const checklistSchema = z.record(z.string(), z.boolean());

const patchSchema = z
  .object({
    status: z.enum(SUBMISSION_STATUSES),
    assigned_to: z.number().int().positive().nullable(),
    editor_case_type: z.enum(CASE_TYPES).nullable(),
    verification_checklist: checklistSchema,
  })
  .partial()
  .strict();

router.patch('/desk/submissions/:id', requireRole('admin', 'editor'), (req, res) => {
  const id = parseId(req.params.id);
  const existing = db.prepare('SELECT status, editor_case_type, verification_checklist FROM submissions WHERE id = ?').get(id) as
    | { status: SubmissionStatus; editor_case_type: CaseType | null; verification_checklist: string }
    | undefined;
  if (!existing) throw new HttpError(404, 'Submission not found');

  const patch = parse(patchSchema, req.body);
  if (
    patch.status === undefined &&
    patch.assigned_to === undefined &&
    patch.editor_case_type === undefined &&
    patch.verification_checklist === undefined
  ) {
    throw new HttpError(400, 'No changes provided');
  }

  if (patch.assigned_to) {
    const assignee = db
      .prepare(`SELECT id FROM users WHERE id = ? AND role IN ('admin','editor') AND active = 1`)
      .get(patch.assigned_to);
    if (!assignee) {
      throw new HttpError(400, 'Validation failed', { assigned_to: 'Assignee must be an active admin or editor' });
    }
  }

  const sets: string[] = [];
  const values: Record<string, unknown> = { id };
  if (patch.status !== undefined) {
    sets.push('status = @status');
    values.status = patch.status;
  }
  if (patch.assigned_to !== undefined) {
    sets.push('assigned_to = @assigned_to');
    values.assigned_to = patch.assigned_to;
  }
  if (patch.editor_case_type !== undefined) {
    sets.push('editor_case_type = @editor_case_type');
    values.editor_case_type = patch.editor_case_type;
  }
  if (patch.verification_checklist !== undefined) {
    const prev = parseJsonField<Record<string, boolean>>(existing.verification_checklist, {});
    sets.push('verification_checklist = @verification_checklist');
    values.verification_checklist = JSON.stringify({ ...prev, ...patch.verification_checklist });
  }

  db.prepare(`UPDATE submissions SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = @id`).run(values);

  const changes: string[] = [];
  if (patch.status !== undefined && patch.status !== existing.status) {
    changes.push(`Status changed from ${existing.status} to ${patch.status}`);
  }
  if (patch.assigned_to !== undefined) {
    const name = patch.assigned_to
      ? (db.prepare('SELECT name FROM users WHERE id = ?').get(patch.assigned_to) as { name: string }).name
      : null;
    changes.push(name ? `Assigned to ${name}` : 'Unassigned');
  }
  if (patch.editor_case_type !== undefined && patch.editor_case_type !== existing.editor_case_type) {
    changes.push(
      patch.editor_case_type
        ? `Editor classified as ${patch.editor_case_type.replace('_', ' ')}`
        : 'Editor classification cleared',
    );
  }
  if (changes.length) {
    db.prepare('INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)').run(
      id,
      req.user!.id,
      changes.join('. ') + '.',
    );
  }

  res.json(loadSubmission(id));
});

router.post('/desk/submissions/:id/notes', (req, res) => {
  const id = parseId(req.params.id);
  const { body } = parse(z.object({ body: z.string().trim().min(1).max(5000) }), req.body);
  const exists = db.prepare('SELECT 1 FROM submissions WHERE id = ?').get(id);
  if (!exists) throw new HttpError(404, 'Submission not found');

  const info = db
    .prepare('INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)')
    .run(id, req.user!.id, body);
  db.prepare(`UPDATE submissions SET updated_at = datetime('now') WHERE id = ?`).run(id);
  const note = db
    .prepare(
      `SELECT n.id, n.submission_id, n.user_id, u.name AS user_name, n.body, n.created_at
       FROM submission_notes n JOIN users u ON u.id = n.user_id WHERE n.id = ?`,
    )
    .get(info.lastInsertRowid);
  res.status(201).json({ note });
});

router.post('/desk/submissions/:id/analyze', requireRole('admin', 'editor'), async (req, res) => {
  const id = parseId(req.params.id);
  const exists = db.prepare('SELECT 1 FROM submissions WHERE id = ?').get(id);
  if (!exists) throw new HttpError(404, 'Submission not found');

  db.prepare(
    `UPDATE submissions SET ai_status = 'pending', updated_at = datetime('now') WHERE id = ?`,
  ).run(id);

  await analyzeSubmission(id);
  db.prepare('INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)').run(
    id,
    req.user!.id,
    'Re-ran AI impact documentation analysis.',
  );
  res.json(loadSubmission(id));
});

const sealSchema = z.object({
  seal_reviewer_name: z.string().trim().min(1).max(200),
  seal_reviewer_role: z.enum(EDITORIAL_SEAL_ROLES),
  seal_auth_note: z.string().trim().min(1).max(5000),
});

router.post('/desk/submissions/:id/seal', requireRole('admin', 'editor'), (req, res) => {
  const id = parseId(req.params.id);
  const existing = db
    .prepare('SELECT id, sealed_at, status FROM submissions WHERE id = ?')
    .get(id) as { id: number; sealed_at: string | null; status: SubmissionStatus } | undefined;
  if (!existing) throw new HttpError(404, 'Submission not found');
  if (existing.sealed_at) throw new HttpError(409, 'This submission is already sealed');

  const data = parse(sealSchema, req.body);
  const nextStatus =
    existing.status === 'published' || existing.status === 'rejected' ? existing.status : 'accepted';

  db.prepare(
    `UPDATE submissions SET
       seal_reviewer_name = @seal_reviewer_name,
       seal_reviewer_role = @seal_reviewer_role,
       seal_auth_note = @seal_auth_note,
       sealed_at = datetime('now'),
       sealed_by = @sealed_by,
       status = @status,
       updated_at = datetime('now')
     WHERE id = @id`,
  ).run({
    id,
    ...data,
    sealed_by: req.user!.id,
    status: nextStatus,
  });

  db.prepare('INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)').run(
    id,
    req.user!.id,
    `Editorial verification sealed by ${data.seal_reviewer_name} (${data.seal_reviewer_role}).`,
  );

  res.json(loadSubmission(id));
});

export default router;
