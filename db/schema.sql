-- SpeaKen database schema (PostgreSQL 13 or later). Matches the server code.
-- Safe to run many times: it creates what is missing and adds new columns to an older database.
-- Usage: psql "$DATABASE_URL" -f db/schema.sql

-- ---------- Users and access ----------
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'STUDENT',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'STUDENT';
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR(150);
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS language VARCHAR(50) DEFAULT 'English';

CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- Speaking practice ----------
CREATE TABLE IF NOT EXISTS topics (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(50),
    description TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE topics ADD COLUMN IF NOT EXISTS difficulty VARCHAR(20) DEFAULT 'intermediate';
ALTER TABLE topics ADD COLUMN IF NOT EXISTS reading_text TEXT;
ALTER TABLE topics ADD COLUMN IF NOT EXISTS key_facts JSONB NOT NULL DEFAULT '[]';
ALTER TABLE topics ADD COLUMN IF NOT EXISTS vocabulary JSONB NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS practice_sessions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id BIGINT REFERENCES topics(id) ON DELETE SET NULL,
    session_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'research';
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS topic VARCHAR(255);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS topic_guidance TEXT;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS language VARCHAR(50);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS category VARCHAR(50);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS difficulty VARCHAR(20);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS research_duration_seconds INTEGER;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS speaking_time_limit INTEGER;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS speaking_duration_seconds INTEGER;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS recording_url TEXT;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS transcript TEXT;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS evaluation_scale VARCHAR(20) NOT NULL DEFAULT '100-point';
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS overall_score NUMERIC(5,2);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS overall_band NUMERIC(3,1);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS content_score NUMERIC(5,2);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS fluency_score NUMERIC(5,2);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS grammar_score NUMERIC(5,2);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS vocabulary_score NUMERIC(5,2);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS pronunciation_score NUMERIC(5,2);
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS words_per_minute INTEGER;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS feedback_summary TEXT;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS strengths JSONB NOT NULL DEFAULT '[]';
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS improvements JSONB NOT NULL DEFAULT '[]';
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS filler_words_notes TEXT;

CREATE TABLE IF NOT EXISTS user_known_words (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    word_id VARCHAR(40) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, word_id)
);

-- ---------- Indexes ----------
CREATE INDEX IF NOT EXISTS idx_topics_category ON topics(category);
CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON practice_sessions(user_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_recording ON practice_sessions(recording_url);
