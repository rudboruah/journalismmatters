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

CREATE TABLE IF NOT EXISTS desk_pages (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  path TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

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
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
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
  uuid TEXT NOT NULL DEFAULT '',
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
  author_website TEXT NOT NULL DEFAULT '',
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
  research_status TEXT NOT NULL DEFAULT 'idle'
    CHECK (research_status IN ('idle','queued','running','ready','failed')),
  research_stage TEXT NOT NULL DEFAULT 'idle',
  draft_story_id INTEGER REFERENCES stories(id) ON DELETE SET NULL,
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

CREATE TABLE IF NOT EXISTS research_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'link_dossier',
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','ready','failed')),
  error TEXT NOT NULL DEFAULT '',
  started_at TEXT,
  finished_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_research_jobs_submission ON research_jobs(submission_id);

CREATE TABLE IF NOT EXISTS research_artifacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  job_id INTEGER REFERENCES research_jobs(id) ON DELETE SET NULL,
  kind TEXT NOT NULL DEFAULT 'link'
    CHECK (kind IN ('original_story','evidence','mention','official','video','author','other')),
  url TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  excerpt TEXT NOT NULL DEFAULT '',
  source_label TEXT NOT NULL DEFAULT '',
  published_label TEXT NOT NULL DEFAULT '',
  meta_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'ready'
    CHECK (status IN ('pending','ready','failed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_research_artifacts_submission ON research_artifacts(submission_id);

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

-- Live LLM prompt bodies (seeded from app/api/prompts/*.txt; admin-editable).
CREATE TABLE IF NOT EXISTS prompts (
  key TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by INTEGER REFERENCES users(id)
);
