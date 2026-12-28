-- Public Health Dialogue & Voices & EJPHCM PostgreSQL Schema (NeonDB)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  clerk_user_id TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  affiliation TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS posts (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  section TEXT NOT NULL,
  sub_pillar TEXT,
  excerpt TEXT NOT NULL,
  body_paragraphs JSONB NOT NULL,
  pull_quote TEXT,
  author_name TEXT NOT NULL,
  author_credentials TEXT NOT NULL,
  image_url TEXT,
  image_caption TEXT,
  reading_time TEXT NOT NULL,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_posts_section_published
  ON posts (section, published_at DESC);

CREATE TABLE IF NOT EXISTS nma_videos (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  series TEXT NOT NULL,
  duration TEXT NOT NULL,
  aired_at TEXT NOT NULL,
  thumbnail_url TEXT,
  video_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS journal_submissions (
  id SERIAL PRIMARY KEY,
  accession_code TEXT UNIQUE NOT NULL,
  author_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  clerk_user_id TEXT NOT NULL,
  author_email TEXT NOT NULL,
  author_name TEXT NOT NULL,
  title TEXT NOT NULL,
  article_type TEXT NOT NULL,
  authors_list TEXT NOT NULL,
  affiliations TEXT NOT NULL,
  abstract TEXT NOT NULL,
  keywords TEXT NOT NULL,
  conflict_of_interest TEXT NOT NULL DEFAULT 'None declared',
  r2_object_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_mime TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'awaiting_payment',
  editor_note TEXT NOT NULL DEFAULT '',
  volume TEXT NOT NULL DEFAULT '',
  issue TEXT NOT NULL DEFAULT '',
  pages TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_journal_submissions_status
  ON journal_submissions (status, published_at DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_journal_submissions_clerk_user
  ON journal_submissions (clerk_user_id);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  submission_id INTEGER REFERENCES journal_submissions(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reference TEXT UNIQUE NOT NULL,
  currency TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  channel TEXT NOT NULL DEFAULT '',
  author_email TEXT NOT NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_submission_id
  ON payments (submission_id, created_at DESC);
