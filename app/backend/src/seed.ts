import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { env } from './env';
import {
  db,
  DESK_PAGES,
  DEFAULT_ROLE_PAGE_ACCESS,
  initDb,
  slugify,
  USER_ROLES,
} from './db';
import {
  BOARD_MEMBERS,
  CRISIS_STATS,
  FUNDING_MODELS,
  JOURNALISM_ROLES,
  ORG_OBJECTS,
  STORIES,
  THEMES,
  VIDEOS,
} from './seed-data';

const count = (table: string): number => (db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;

function seedUsers(): void {
  /** Keep seeded desk accounts in sync with .env (create or refresh password/name/role). */
  const upsert = db.prepare(`
    INSERT INTO users (email, name, password_hash, role, active)
    VALUES (@email, @name, @hash, @role, 1)
    ON CONFLICT(email) DO UPDATE SET
      name = excluded.name,
      password_hash = excluded.password_hash,
      role = excluded.role,
      active = 1
  `);
  const entries = [
    { ...env.admin, role: 'admin' as const },
    { ...env.editor, role: 'editor' as const },
    {
      email: process.env.CONTRIBUTOR_EMAIL || 'contributor@journalismmatters.world',
      name: process.env.CONTRIBUTOR_NAME || 'Desk Contributor',
      password: process.env.CONTRIBUTOR_PASSWORD || 'ChangeMeContributor!',
      role: 'contributor' as const,
    },
  ];
  for (const u of entries) {
    if (!u.email || !u.password) {
      console.warn(`[seed] Skipping ${u.role} user: email/password not set in .env`);
      continue;
    }
    const existed = db.prepare('SELECT id FROM users WHERE email = ?').get(u.email);
    upsert.run({
      email: u.email,
      name: u.name,
      hash: bcrypt.hashSync(u.password, 10),
      role: u.role,
    });
    console.log(`[seed] ${existed ? 'Updated' : 'Created'} ${u.role} user ${u.email}`);
  }
}

/** Always upsert page registry; seed access matrix only when empty. */
function seedAccessControl(): void {
  const upsertPage = db.prepare(`
    INSERT INTO desk_pages (key, label, path, description, sort_order)
    VALUES (@key, @label, @path, @description, @sort_order)
    ON CONFLICT(key) DO UPDATE SET
      label = excluded.label,
      path = excluded.path,
      description = excluded.description,
      sort_order = excluded.sort_order
  `);
  for (const page of DESK_PAGES) upsertPage.run(page);

  if (count('role_page_access') > 0) return;

  const insert = db.prepare('INSERT INTO role_page_access (role, page_key) VALUES (?, ?)');
  for (const role of USER_ROLES) {
    for (const key of DEFAULT_ROLE_PAGE_ACCESS[role]) insert.run(role, key);
  }
  console.log('[seed] Seeded default role → page access matrix');
}

function seedThemes(): void {
  if (count('themes') > 0) return;
  const insert = db.prepare('INSERT INTO themes (name, slug) VALUES (?, ?)');
  for (const name of THEMES) insert.run(name, slugify(name));
}

function seedStories(): void {
  if (count('stories') > 0) return;
  const insert = db.prepare(`
    INSERT INTO stories (
      slug, title, lede, theme, country, region, year_label, outlet, outlet_type, published_label, method,
      impact_type, impact_summary, byline, hero_image, hero_alt, hero_caption, bearing_witness, what_changed,
      what_changed_note, why_it_mattered, quote_text, quote_attribution, newsroom_today, original_url,
      secondary_link_label, secondary_link_url, support_label, support_url, status, featured, lat, lng
    ) VALUES (
      @slug, @title, @lede, @theme, @country, @region, @year_label, @outlet, @outlet_type, @published_label, @method,
      @impact_type, @impact_summary, @byline, @hero_image, @hero_alt, @hero_caption, @bearing_witness, @what_changed,
      @what_changed_note, @why_it_mattered, @quote_text, @quote_attribution, @newsroom_today, @original_url,
      @secondary_link_label, @secondary_link_url, @support_label, @support_url, @status, @featured, @lat, @lng
    )
  `);
  for (const s of STORIES) {
    insert.run({
      ...s,
      bearing_witness: JSON.stringify(s.bearing_witness),
      what_changed: JSON.stringify(s.what_changed),
      why_it_mattered: JSON.stringify(s.why_it_mattered),
    });
  }
}

function seedFunding(): void {
  if (count('funding_models') > 0) return;
  const insert = db.prepare(
    `INSERT INTO funding_models (category, where_label, name, text, url, link_text, sort_order)
     VALUES (@category, @where_label, @name, @text, @url, @link_text, @sort_order)`,
  );
  for (const m of FUNDING_MODELS) insert.run(m);
}

function seedVideos(): void {
  if (count('videos') > 0) return;
  const insert = db.prepare(
    `INSERT INTO videos (title, theme, meta, length_label, featured, story_slug, status)
     VALUES (@title, @theme, @meta, @length_label, @featured, @story_slug, @status)`,
  );
  for (const v of VIDEOS) insert.run(v);
}

function seedAboutAndWhy(): void {
  if (count('board_members') === 0) {
    const insert = db.prepare('INSERT INTO board_members (name, role, bio, sort_order) VALUES (@name, @role, @bio, @sort_order)');
    for (const b of BOARD_MEMBERS) insert.run(b);
  }
  if (count('org_objects') === 0) {
    const insert = db.prepare('INSERT INTO org_objects (n, title, text, sort_order) VALUES (@n, @title, @text, @sort_order)');
    for (const o of ORG_OBJECTS) insert.run(o);
  }
  if (count('crisis_stats') === 0) {
    const insert = db.prepare(
      `INSERT INTO crisis_stats (region, figure, text, source, url, sort_order)
       VALUES (@region, @figure, @text, @source, @url, @sort_order)`,
    );
    for (const s of CRISIS_STATS) insert.run(s);
  }
  if (count('journalism_roles') === 0) {
    const insert = db.prepare('INSERT INTO journalism_roles (title, text, sort_order) VALUES (@title, @text, @sort_order)');
    for (const r of JOURNALISM_ROLES) insert.run(r);
  }
}

function daysAgo(days: number, hour = 10): string {
  const d = new Date(Date.now() - days * 86_400_000);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

function seedSampleSubmissions(): void {
  if (count('submissions') > 0) return;
  const userId = (email?: string): number | null => {
    if (!email) return null;
    const row = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
    return row?.id ?? null;
  };
  const admin = userId(env.admin.email);
  const editor = userId(env.editor.email);

  const samples = [
    {
      submitter_name: 'Amara Okafor',
      submitter_email: 'amara.okafor@example.org',
      submitter_role: 'Investigations editor',
      outlet: 'The Lagos Ledger',
      country: 'Nigeria',
      story_title: 'Ghost schools: how a county paid millions for classrooms that did not exist',
      story_url: 'https://example.org/lagos-ledger/ghost-schools',
      theme: 'Corruption',
      impact_summary:
        'The state auditor opened an inquiry, two officials were suspended and the education budget was published line by line.',
      notes: 'Happy to share documents and to arrange an interview with the lead reporter.',
      status: 'new',
      assigned_to: null as number | null,
      created_at: daysAgo(1, 14),
    },
    {
      submitter_name: 'Tomás Herrera',
      submitter_email: 'tomas.herrera@example.org',
      submitter_role: 'Managing editor',
      outlet: 'La Voz del Valle',
      country: 'Colombia',
      story_title: 'The river that stopped running: tracing illegal water diversion in the Cauca valley',
      story_url: 'https://example.org/la-voz-del-valle/rio-cauca',
      theme: 'Environment',
      impact_summary: 'Regulators ordered the diversion channels closed and fined three plantation owners.',
      notes: '',
      status: 'in_review',
      assigned_to: editor,
      created_at: daysAgo(4, 9),
    },
    {
      submitter_name: 'Priya Nair',
      submitter_email: 'priya.nair@example.org',
      submitter_role: 'Reporter',
      outlet: 'Malabar Chronicle',
      country: 'India',
      story_title: 'Counting the dead: the hospital data that officials had not published',
      story_url: 'https://example.org/malabar-chronicle/counting-the-dead',
      theme: 'Public health',
      impact_summary: 'The health department began publishing weekly hospital mortality figures after the series ran.',
      notes: 'We would like to confirm which parts of the impact are verifiable before you publish.',
      status: 'needs_info',
      assigned_to: admin,
      created_at: daysAgo(8, 11),
    },
    {
      submitter_name: 'Jonas Lindqvist',
      submitter_email: 'jonas.lindqvist@example.org',
      submitter_role: 'Editor-in-chief',
      outlet: 'Norrland Posten',
      country: 'Sweden',
      story_title: 'Behind closed doors: the council contracts that never went to tender',
      story_url: 'https://example.org/norrland-posten/closed-doors',
      theme: 'Local democracy',
      impact_summary: 'The council adopted a new procurement policy and the chief executive resigned.',
      notes: '',
      status: 'accepted',
      assigned_to: editor,
      created_at: daysAgo(15, 8),
    },
    {
      submitter_name: 'Elena Petrova',
      submitter_email: 'elena.petrova@example.org',
      submitter_role: 'Founder',
      outlet: 'Open Courtroom',
      country: 'Bulgaria',
      story_title: 'Verdict without evidence: documenting a year of closed hearings',
      story_url: 'https://example.org/open-courtroom/verdict-without-evidence',
      theme: 'Human rights',
      impact_summary: 'Hearings were opened to the public and the judicial council launched a review of procedure.',
      notes: 'We are a small nonprofit with two full-time reporters.',
      status: 'rejected',
      assigned_to: admin,
      created_at: daysAgo(22, 13),
    },
  ];

  const insert = db.prepare(`
    INSERT INTO submissions (
      submitter_name, submitter_email, submitter_role, outlet, country, story_title, story_url, theme,
      impact_summary, notes, status, assigned_to, created_at, updated_at
    ) VALUES (
      @submitter_name, @submitter_email, @submitter_role, @outlet, @country, @story_title, @story_url, @theme,
      @impact_summary, @notes, @status, @assigned_to, @created_at, @created_at
    )
  `);
  const ids = samples.map((s) => Number(insert.run(s).lastInsertRowid));

  const addNote = db.prepare('INSERT INTO submission_notes (submission_id, user_id, body, created_at) VALUES (?, ?, ?, ?)');
  const notes: [number, number | null, string, string][] = [
    [ids[1], editor, 'Checked the regulator order: the closure notice and fines are public. Waiting on the newsroom for the original data.', daysAgo(3, 15)],
    [ids[2], admin, 'Emailed Priya asking for the source of the mortality figures and the date the department began publishing.', daysAgo(6, 10)],
    [ids[3], editor, 'Verified the resignation and the new procurement policy against council minutes. Good fit for the Local democracy theme.', daysAgo(13, 16)],
    [ids[4], admin, 'Impact is not yet independently confirmed and the story is more than three years old. Declined with encouragement to resubmit.', daysAgo(20, 9)],
  ];
  for (const [submissionId, uid, body, createdAt] of notes) {
    if (uid) addNote.run(submissionId, uid, body, createdAt);
  }
}

const CONTENT_TABLES = [
  'submission_notes',
  'submissions',
  'journalism_roles',
  'crisis_stats',
  'org_objects',
  'board_members',
  'videos',
  'funding_models',
  'stories',
  'themes',
];

export function seedAll(options: { reset?: boolean } = {}): void {
  initDb();
  if (options.reset) {
    db.transaction(() => {
      for (const t of CONTENT_TABLES) db.exec(`DELETE FROM ${t}`);
      db.exec(`DELETE FROM sqlite_sequence WHERE name IN (${CONTENT_TABLES.map((t) => `'${t}'`).join(',')})`);
    })();
    console.log('[seed] Reset content tables (users and newsletter subscribers kept).');
  }
  db.transaction(() => {
    seedUsers();
    seedAccessControl();
    seedThemes();
    seedStories();
    seedFunding();
    seedVideos();
    seedAboutAndWhy();
    seedSampleSubmissions();
  })();
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  seedAll({ reset: process.argv.includes('--reset') });
  const tables = [
    'users',
    'desk_pages',
    'role_page_access',
    'themes',
    'stories',
    'funding_models',
    'videos',
    'submissions',
    'submission_notes',
    'board_members',
    'org_objects',
    'crisis_stats',
    'journalism_roles',
  ];
  console.log('[seed] Done. Row counts:');
  for (const t of tables) console.log(`  ${t}: ${count(t)}`);
}
