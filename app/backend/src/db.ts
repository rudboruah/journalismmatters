import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './env';

fs.mkdirSync(path.dirname(env.dbPath), { recursive: true });

export const db = new Database(env.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/** Publishing lives on stories — nominations stop at accepted / rejected. */
export const SUBMISSION_STATUSES = ['new', 'in_review', 'needs_info', 'accepted', 'rejected'] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const USER_ROLES = ['admin', 'editor', 'contributor'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const FUNDING_CATEGORIES = ['public', 'platform', 'philanthropy', 'reader', 'invest', 'ownership'] as const;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','editor','contributor')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  avatar_url TEXT NOT NULL DEFAULT '',
  editorial_title TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Desk pages that can be granted to roles (RBAC).
CREATE TABLE IF NOT EXISTS desk_pages (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  path TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Which roles may open which desk pages. Admin always bypasses this table.
CREATE TABLE IF NOT EXISTS role_page_access (
  role TEXT NOT NULL CHECK (role IN ('admin','editor','contributor')),
  page_key TEXT NOT NULL REFERENCES desk_pages(key) ON DELETE CASCADE,
  PRIMARY KEY (role, page_key)
);

CREATE TABLE IF NOT EXISTS themes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS stories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  lede TEXT NOT NULL DEFAULT '',
  theme TEXT NOT NULL,
  country TEXT NOT NULL,
  region TEXT NOT NULL,
  year_label TEXT NOT NULL DEFAULT '',
  outlet TEXT NOT NULL DEFAULT '',
  outlet_type TEXT NOT NULL DEFAULT '',
  published_label TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL DEFAULT '',
  impact_type TEXT NOT NULL DEFAULT '',
  impact_summary TEXT NOT NULL DEFAULT '',
  byline TEXT NOT NULL DEFAULT '',
  hero_image TEXT,
  hero_alt TEXT,
  hero_caption TEXT,
  bearing_witness TEXT NOT NULL DEFAULT '[]',
  what_changed TEXT NOT NULL DEFAULT '[]',
  what_changed_note TEXT NOT NULL DEFAULT '',
  why_it_mattered TEXT NOT NULL DEFAULT '[]',
  quote_text TEXT NOT NULL DEFAULT '',
  quote_attribution TEXT NOT NULL DEFAULT '',
  newsroom_today TEXT NOT NULL DEFAULT '',
  original_url TEXT,
  secondary_link_label TEXT,
  secondary_link_url TEXT,
  support_label TEXT,
  support_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('published','draft')),
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0,1)),
  lat REAL,
  lng REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_stories_status ON stories(status);
CREATE INDEX IF NOT EXISTS idx_stories_theme ON stories(theme);

CREATE TABLE IF NOT EXISTS funding_models (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL CHECK (category IN ('public','platform','philanthropy','reader','invest','ownership')),
  where_label TEXT NOT NULL,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  url TEXT NOT NULL,
  link_text TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS videos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  theme TEXT NOT NULL,
  meta TEXT NOT NULL DEFAULT '',
  length_label TEXT NOT NULL DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0,1)),
  story_slug TEXT,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','draft'))
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submitter_name TEXT NOT NULL,
  submitter_email TEXT NOT NULL,
  submitter_role TEXT NOT NULL DEFAULT '',
  relationship_to_story TEXT NOT NULL DEFAULT '',
  submitter_linkedin TEXT NOT NULL DEFAULT '',
  submitter_twitter TEXT NOT NULL DEFAULT '',
  outlet TEXT NOT NULL,
  country TEXT NOT NULL,
  story_title TEXT NOT NULL,
  story_url TEXT NOT NULL,
  theme TEXT NOT NULL DEFAULT '',
  published_label TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT '',
  author_linkedin TEXT NOT NULL DEFAULT '',
  author_twitter TEXT NOT NULL DEFAULT '',
  claimed_case_type TEXT NOT NULL DEFAULT 'unclear'
    CHECK (claimed_case_type IN ('impact','bearing_witness','both','unclear')),
  witness_summary TEXT NOT NULL DEFAULT '',
  impact_summary TEXT NOT NULL,
  evidence_urls TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_review','needs_info','accepted','rejected')),
  assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ai_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (ai_status IN ('pending','ready','failed','skipped')),
  ai_analysis TEXT,
  ai_analyzed_at TEXT,
  editor_case_type TEXT
    CHECK (editor_case_type IS NULL OR editor_case_type IN ('impact','bearing_witness','both','unclear')),
  verification_checklist TEXT NOT NULL DEFAULT '{}',
  seal_reviewer_name TEXT NOT NULL DEFAULT '',
  seal_reviewer_role TEXT NOT NULL DEFAULT '',
  seal_auth_note TEXT NOT NULL DEFAULT '',
  sealed_at TEXT,
  sealed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions(status);

CREATE TABLE IF NOT EXISTS submission_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_submission_notes_submission ON submission_notes(submission_id);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS board_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  bio TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS org_objects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  n TEXT NOT NULL,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS crisis_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  region TEXT NOT NULL CHECK (region IN ('us','europe')),
  figure TEXT NOT NULL,
  text TEXT NOT NULL,
  source TEXT NOT NULL,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS journalism_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
`;

function tableColumns(table: string): Set<string> {
  return new Set((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name));
}

function addColumnIfMissing(table: string, name: string, ddl: string): void {
  if (tableColumns(table).has(name)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
}

function migrate(): void {
  addColumnIfMissing('users', 'active', 'active INTEGER NOT NULL DEFAULT 1');
  addColumnIfMissing('users', 'avatar_url', "avatar_url TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('users', 'editorial_title', "editorial_title TEXT NOT NULL DEFAULT ''");

  // Impact Documentation Protocol fields on submissions (existing DBs).
  addColumnIfMissing('submissions', 'relationship_to_story', "relationship_to_story TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'submitter_linkedin', "submitter_linkedin TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'submitter_twitter', "submitter_twitter TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'published_label', "published_label TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'author_name', "author_name TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'author_linkedin', "author_linkedin TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'author_twitter', "author_twitter TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'claimed_case_type', "claimed_case_type TEXT NOT NULL DEFAULT 'unclear'");
  addColumnIfMissing('submissions', 'witness_summary', "witness_summary TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'evidence_urls', "evidence_urls TEXT NOT NULL DEFAULT '[]'");
  addColumnIfMissing('submissions', 'ai_status', "ai_status TEXT NOT NULL DEFAULT 'pending'");
  addColumnIfMissing('submissions', 'ai_analysis', 'ai_analysis TEXT');
  addColumnIfMissing('submissions', 'ai_analyzed_at', 'ai_analyzed_at TEXT');
  addColumnIfMissing('submissions', 'editor_case_type', 'editor_case_type TEXT');
  addColumnIfMissing('submissions', 'verification_checklist', "verification_checklist TEXT NOT NULL DEFAULT '{}'");
  addColumnIfMissing('submissions', 'seal_reviewer_name', "seal_reviewer_name TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'seal_reviewer_role', "seal_reviewer_role TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'seal_auth_note', "seal_auth_note TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing('submissions', 'sealed_at', 'sealed_at TEXT');
  addColumnIfMissing('submissions', 'sealed_by', 'sealed_by INTEGER REFERENCES users(id) ON DELETE SET NULL');

  // Publishing lives on stories — fold legacy nomination `published` into `accepted`.
  if (tableColumns('submissions').has('draft_story_id') && tableColumns('stories').has('active')) {
    db.prepare(
      `UPDATE submissions
       SET draft_story_id = NULL, updated_at = datetime('now')
       WHERE draft_story_id IS NOT NULL
         AND draft_story_id IN (SELECT id FROM stories WHERE COALESCE(active, 1) = 0)`,
    ).run();
  }
  if (tableColumns('submissions').has('status')) {
    db.prepare(
      `UPDATE submissions SET status = 'accepted', updated_at = datetime('now') WHERE status = 'published'`,
    ).run();
  }
}

export const CASE_TYPES = ['impact', 'bearing_witness', 'both', 'unclear'] as const;
export type CaseType = (typeof CASE_TYPES)[number];

export const RELATIONSHIPS = [
  'reporter',
  'editor',
  'outlet_staff',
  'reader',
  'subject_or_source',
  'other',
] as const;

/** Roles authorised to seal editorial verification. */
export const EDITORIAL_SEAL_ROLES = [
  'Head of Editorial & Curation',
  'Research & Verification Manager',
  'Editorial Board Reviewer',
] as const;

/** Human-in-the-loop verification checklist for editors. */
export const VERIFICATION_CHECKS = [
  {
    key: 'author_identity_confirmed',
    label: 'Author identity checked',
    hint: 'Name and social profiles match the byline / newsroom page.',
  },
  {
    key: 'outlet_verified',
    label: 'Outlet verified',
    hint: 'Publication exists and is a known independent / public-interest outlet.',
  },
  {
    key: 'original_reporting_checked',
    label: 'Original reporting opened',
    hint: 'Story URL loads and matches the nominated title.',
  },
  {
    key: 'witness_claim_clear',
    label: 'Bearing-witness claim is clear',
    hint: 'What was documented / put on the record is specific.',
  },
  {
    key: 'impact_claim_clear',
    label: 'Impact claim is clear',
    hint: 'What changed is stated as a concrete outcome, not vague praise.',
  },
  {
    key: 'impact_evidence_independent',
    label: 'Independent evidence of change',
    hint: 'Official notice, coverage elsewhere, or primary document supports the outcome.',
  },
  {
    key: 'causality_cautious',
    label: 'Causality treated carefully',
    hint: 'Contribution of the journalism is plausible; overclaim flagged if needed.',
  },
  {
    key: 'ready_to_accept',
    label: 'Ready to accept for the site',
    hint: 'Enough verified material to draft an impact / witness case page.',
  },
] as const;

export function initDb(): void {
  db.exec(SCHEMA);
  migrate();
}

/** Canonical desk pages for Journalism Matters. */
export const DESK_PAGES = [
  {
    key: 'overview',
    label: 'Overview',
    path: '/desk',
    description: 'Dashboard with submission and story counts',
    sort_order: 10,
  },
  {
    key: 'submissions',
    label: 'Submissions',
    path: '/desk/submissions',
    description: 'Review and manage story nominations',
    sort_order: 20,
  },
  {
    key: 'stories',
    label: 'Stories',
    path: '/desk/stories',
    description: 'Publish, feature, and edit impact stories',
    sort_order: 30,
  },
  {
    key: 'admin',
    label: 'Admin',
    path: '/desk/admin',
    description: 'Manage users and role access to desk pages',
    sort_order: 100,
  },
] as const;

export type DeskPageKey = (typeof DESK_PAGES)[number]['key'];

/** Default access matrix. Admin is master and always has every page. */
export const DEFAULT_ROLE_PAGE_ACCESS: Record<UserRole, DeskPageKey[]> = {
  admin: ['overview', 'submissions', 'stories', 'admin'],
  editor: ['overview', 'submissions', 'stories'],
  contributor: ['overview', 'submissions'],
};

export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
