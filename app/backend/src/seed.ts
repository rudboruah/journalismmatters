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

const BOOTSTRAP_ADMIN_PASSWORD = 'ChangeMeAdmin!';

function displayNameFromEmail(email: string): string {
  const local = email.split('@')[0] || 'Administrator';
  return local.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || 'Administrator';
}

function seedUsers(): void {
  /** Ensure ADMIN_EMAIL exists as master admin. Never overwrite name/password. */
  const email = (env.adminEmail || '').trim().toLowerCase();
  if (!email) {
    console.log('[seed] ADMIN_EMAIL not set; desk users are managed only in SQLite');
    return;
  }
  const row = db
    .prepare('SELECT id, role, active FROM users WHERE lower(email) = ?')
    .get(email) as { id: number; role: string; active: number } | undefined;
  if (row) {
    if (row.role !== 'admin' || !row.active) {
      db.prepare("UPDATE users SET role = 'admin', active = 1 WHERE id = ?").run(row.id);
      console.log(`[seed] Restored master admin role for ${email}`);
    } else {
      console.log(`[seed] Master admin present: ${email}`);
    }
    return;
  }
  db.prepare(
    `INSERT INTO users (email, name, password_hash, role, active)
     VALUES (?, ?, ?, 'admin', 1)`,
  ).run(email, displayNameFromEmail(email), bcrypt.hashSync(BOOTSTRAP_ADMIN_PASSWORD, 10));
  console.log(
    `[seed] Created master admin ${email} (temporary password ${BOOTSTRAP_ADMIN_PASSWORD} — change it in Admin)`,
  );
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
  // Fictional example nominations are no longer seeded. Curate desk submissions in the live DB.
  return;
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
