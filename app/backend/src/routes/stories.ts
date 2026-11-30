import { Router } from 'express';
import { z } from 'zod';
import { db, slugify } from '../db';
import { requireAuth, requirePage, requireRole } from '../middleware/auth';
import { HttpError, parse, parseId } from '../middleware/errors';

const router = Router();

interface StoryRow {
  id: number;
  slug: string;
  title: string;
  lede: string;
  theme: string;
  country: string;
  region: string;
  year_label: string;
  outlet: string;
  outlet_type: string;
  published_label: string;
  method: string;
  impact_type: string;
  impact_summary: string;
  byline: string;
  hero_image: string | null;
  hero_alt: string | null;
  hero_caption: string | null;
  bearing_witness: string;
  what_changed: string;
  what_changed_note: string;
  why_it_mattered: string;
  quote_text: string;
  quote_attribution: string;
  newsroom_today: string;
  original_url: string | null;
  secondary_link_label: string | null;
  secondary_link_url: string | null;
  support_label: string | null;
  support_url: string | null;
  status: 'published' | 'draft';
  featured: number;
  lat: number | null;
  lng: number | null;
  created_at: string;
  updated_at: string;
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/** Card/list shape: no long-form body. */
function toSummary(row: StoryRow) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    lede: row.lede,
    theme: row.theme,
    country: row.country,
    region: row.region,
    year_label: row.year_label,
    outlet: row.outlet,
    outlet_type: row.outlet_type,
    impact_type: row.impact_type,
    impact_summary: row.impact_summary,
    hero_image: row.hero_image,
    hero_alt: row.hero_alt,
    featured: row.featured === 1,
    status: row.status,
    lat: row.lat,
    lng: row.lng,
    updated_at: row.updated_at,
  };
}

/** Full story with JSON columns parsed and the "story facts" sidebar precomputed. */
function toDetail(row: StoryRow) {
  return {
    ...toSummary(row),
    published_label: row.published_label,
    method: row.method,
    byline: row.byline,
    hero_caption: row.hero_caption,
    bearing_witness: parseJson<string[]>(row.bearing_witness, []),
    what_changed: parseJson<{ title: string; text: string }[]>(row.what_changed, []),
    what_changed_note: row.what_changed_note,
    why_it_mattered: parseJson<string[]>(row.why_it_mattered, []),
    quote_text: row.quote_text,
    quote_attribution: row.quote_attribution,
    newsroom_today: row.newsroom_today,
    original_url: row.original_url,
    secondary_link_label: row.secondary_link_label,
    secondary_link_url: row.secondary_link_url,
    support_label: row.support_label,
    support_url: row.support_url,
    created_at: row.created_at,
    facts: [
      { label: 'Outlet', value: row.outlet },
      { label: 'Country', value: row.country },
      { label: 'Published', value: row.published_label },
      { label: 'Type of outlet', value: row.outlet_type },
      { label: 'Theme', value: row.theme },
      { label: 'Method', value: row.method },
      { label: 'Impact type', value: row.impact_type },
    ],
  };
}

// Keyword aliases for the "Type of impact" filter on the Impact Stories page.
const IMPACT_KEYWORDS: Record<string, string[]> = {
  'policy or law change': ['policy', 'law', 'legislat', 'reform'],
  'official investigation': ['investigation', 'inquiry'],
  'resignation or accountability': ['resignation', 'resign', 'accountab', 'ousted'],
  'civic mobilisation': ['mobilisation', 'mobilization'],
  'clean-up or remedy': ['clean-up', 'cleanup', 'remedy'],
};

const escapeLike = (s: string): string => s.replace(/[\\%_]/g, (c) => `\\${c}`);

const listQuerySchema = z.object({
  theme: z.string().trim().optional(),
  region: z.string().trim().optional(),
  q: z.string().trim().optional(),
  newsroom: z.string().trim().optional(),
  impact: z.string().trim().optional(),
  featured: z.enum(['1', 'true', '0', 'false']).optional(),
  sort: z.enum(['recent', 'oldest', 'country']).optional(),
});

const isAll = (v?: string): v is undefined => !v || /^all\b/i.test(v);

router.get('/stories', (req, res) => {
  const query = parse(listQuerySchema, req.query);
  const where: string[] = [`status = 'published'`];
  const params: (string | number)[] = [];

  if (!isAll(query.theme)) {
    where.push('(theme = ? COLLATE NOCASE OR lower(replace(theme, \' \', \'-\')) = lower(?))');
    params.push(query.theme!, query.theme!);
  }
  if (!isAll(query.region)) {
    where.push('region = ? COLLATE NOCASE');
    params.push(query.region!);
  }
  if (query.q) {
    const like = `%${escapeLike(query.q)}%`;
    where.push(
      `(title LIKE ? ESCAPE '\\' OR lede LIKE ? ESCAPE '\\' OR outlet LIKE ? ESCAPE '\\' OR country LIKE ? ESCAPE '\\' OR impact_summary LIKE ? ESCAPE '\\')`,
    );
    params.push(like, like, like, like, like);
  }
  if (!isAll(query.newsroom)) {
    where.push(`outlet_type LIKE ? ESCAPE '\\'`);
    params.push(`%${escapeLike(query.newsroom!)}%`);
  }
  if (!isAll(query.impact)) {
    const key = query.impact!.toLowerCase();
    const keywords = IMPACT_KEYWORDS[key] ?? [key];
    where.push(
      '(' + keywords.map(() => `(impact_type LIKE ? ESCAPE '\\' OR impact_summary LIKE ? ESCAPE '\\')`).join(' OR ') + ')',
    );
    for (const k of keywords) params.push(`%${escapeLike(k)}%`, `%${escapeLike(k)}%`);
  }
  if (query.featured === '1' || query.featured === 'true') where.push('featured = 1');

  const orderBy =
    query.sort === 'oldest'
      ? 'CAST(substr(year_label, 1, 4) AS INTEGER) ASC, id ASC'
      : query.sort === 'country'
        ? 'country COLLATE NOCASE ASC, title ASC'
        : 'CAST(substr(year_label, 1, 4) AS INTEGER) DESC, id DESC';

  const rows = db
    .prepare(`SELECT * FROM stories WHERE ${where.join(' AND ')} ORDER BY ${orderBy}`)
    .all(...params) as StoryRow[];
  res.json({ total: rows.length, stories: rows.map(toSummary) });
});

router.get('/stories/:slug', (req, res) => {
  const row = db.prepare(`SELECT * FROM stories WHERE slug = ? AND status = 'published'`).get(req.params.slug) as
    | StoryRow
    | undefined;
  if (!row) throw new HttpError(404, 'Story not found');
  const related = db
    .prepare(`SELECT * FROM stories WHERE status = 'published' AND id != ? ORDER BY CAST(substr(year_label, 1, 4) AS INTEGER) DESC, id DESC LIMIT 3`)
    .all(row.id) as StoryRow[];
  res.json({ story: toDetail(row), related: related.map(toSummary) });
});

router.get('/themes', (_req, res) => {
  const themes = db
    .prepare(
      `SELECT t.id, t.name, t.slug,
              (SELECT COUNT(*) FROM stories s WHERE s.theme = t.name AND s.status = 'published') AS story_count
       FROM themes t ORDER BY t.id`,
    )
    .all();
  res.json({ themes });
});

// ---------------------------------------------------------------------------
// Editorial desk (admin + editor)
// ---------------------------------------------------------------------------

const desk = Router();
// Scoped to /desk/stories so unmatched requests still fall through to the other routers.
desk.use('/desk/stories', requireAuth, requireRole('admin', 'editor'), requirePage('stories'));

const optionalUrl = z
  .union([z.string().trim().url(), z.literal('')])
  .nullable()
  .transform((v) => (v ? v : null));

const patchSchema = z
  .object({
    slug: z.string().trim().min(1).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens'),
    title: z.string().trim().min(1),
    lede: z.string().trim(),
    theme: z.string().trim().min(1),
    country: z.string().trim().min(1),
    region: z.string().trim().min(1),
    year_label: z.string().trim(),
    outlet: z.string().trim(),
    outlet_type: z.string().trim(),
    published_label: z.string().trim(),
    method: z.string().trim(),
    impact_type: z.string().trim(),
    impact_summary: z.string().trim(),
    byline: z.string().trim(),
    hero_image: z.string().trim().nullable(),
    hero_alt: z.string().trim().nullable(),
    hero_caption: z.string().trim().nullable(),
    bearing_witness: z.array(z.string()),
    what_changed: z.array(z.object({ title: z.string(), text: z.string() })),
    what_changed_note: z.string(),
    why_it_mattered: z.array(z.string()),
    quote_text: z.string(),
    quote_attribution: z.string(),
    newsroom_today: z.string(),
    original_url: optionalUrl,
    secondary_link_label: z.string().trim().nullable(),
    secondary_link_url: optionalUrl,
    support_label: z.string().trim().nullable(),
    support_url: optionalUrl,
    status: z.enum(['published', 'draft']),
    featured: z.union([z.boolean(), z.literal(0), z.literal(1)]).transform((v) => (v ? 1 : 0)),
    lat: z.number().min(-90).max(90).nullable(),
    lng: z.number().min(-180).max(180).nullable(),
  })
  .partial()
  .strict();

const JSON_FIELDS = new Set(['bearing_witness', 'what_changed', 'why_it_mattered']);

function assertThemeExists(name: string): void {
  const exists = db.prepare('SELECT 1 FROM themes WHERE name = ?').get(name);
  if (!exists) throw new HttpError(400, 'Validation failed', { theme: 'Unknown theme' });
}

desk.get('/desk/stories', (req, res) => {
  const { status, q, page, limit } = parse(
    z.object({
      status: z.enum(['published', 'draft']).optional(),
      q: z.string().trim().optional(),
      page: z.coerce.number().int().min(1).optional().default(1),
      limit: z.coerce.number().int().min(1).max(200).optional().default(50),
    }),
    req.query,
  );
  const where: string[] = [];
  const params: Array<string | number> = [];
  if (status) {
    where.push('status = ?');
    params.push(status);
  }
  if (q) {
    where.push(`(title LIKE ? ESCAPE '\\' OR outlet LIKE ? ESCAPE '\\' OR country LIKE ? ESCAPE '\\')`);
    const like = `%${escapeLike(q)}%`;
    params.push(like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM stories ${whereSql}`).get(...params) as { c: number }
  ).c;
  const rows = db
    .prepare(
      `SELECT * FROM stories ${whereSql} ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, (page - 1) * limit) as StoryRow[];
  res.json({ total, page, limit, stories: rows.map(toSummary) });
});

desk.get('/desk/stories/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM stories WHERE id = ?').get(parseId(req.params.id)) as StoryRow | undefined;
  if (!row) throw new HttpError(404, 'Story not found');
  res.json({ story: toDetail(row) });
});

desk.post('/desk/stories', (req, res) => {
  const body = parse(
    z.object({
      title: z.string().trim().min(1),
      theme: z.string().trim().min(1),
      country: z.string().trim().min(1),
      region: z.string().trim().min(1),
      slug: z.string().trim().optional(),
    }),
    req.body,
  );
  assertThemeExists(body.theme);
  const base = slugify(body.slug || body.title) || 'story';
  let slug = base;
  for (let i = 2; db.prepare('SELECT 1 FROM stories WHERE slug = ?').get(slug); i++) slug = `${base}-${i}`;
  const info = db
    .prepare(`INSERT INTO stories (slug, title, theme, country, region, status) VALUES (?, ?, ?, ?, ?, 'draft')`)
    .run(slug, body.title, body.theme, body.country, body.region);
  const row = db.prepare('SELECT * FROM stories WHERE id = ?').get(info.lastInsertRowid) as StoryRow;
  res.status(201).json({ story: toDetail(row) });
});

desk.patch('/desk/stories/:id', (req, res) => {
  const id = parseId(req.params.id);
  const existing = db.prepare('SELECT id FROM stories WHERE id = ?').get(id);
  if (!existing) throw new HttpError(404, 'Story not found');

  const patch = parse(patchSchema, req.body) as Record<string, unknown>;
  const keys = Object.keys(patch);
  if (keys.length === 0) throw new HttpError(400, 'No fields to update');

  if (typeof patch.theme === 'string') assertThemeExists(patch.theme);
  if (typeof patch.slug === 'string') {
    const clash = db.prepare('SELECT 1 FROM stories WHERE slug = ? AND id != ?').get(patch.slug, id);
    if (clash) throw new HttpError(409, 'Another story already uses that slug');
  }

  const sets = keys.map((k) => `${k} = @${k}`);
  const values: Record<string, unknown> = { id };
  for (const k of keys) values[k] = JSON_FIELDS.has(k) ? JSON.stringify(patch[k]) : patch[k];
  db.prepare(`UPDATE stories SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = @id`).run(values);

  const row = db.prepare('SELECT * FROM stories WHERE id = ?').get(id) as StoryRow;
  res.json({ story: toDetail(row) });
});

router.use(desk);

export default router;
