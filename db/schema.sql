-- SpeaKen database schema (PostgreSQL 13 or later)
-- Pre-code-freeze scope + user_known_words (excluded: classes, class_members, assignments.class_id)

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

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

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
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS feedback TEXT;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS feedback_summary TEXT;
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS strengths JSONB NOT NULL DEFAULT '[]';
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS improvements JSONB NOT NULL DEFAULT '[]';
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS filler_words_notes TEXT;

CREATE TABLE IF NOT EXISTS audio_recordings (
    id BIGSERIAL PRIMARY KEY,
    session_id BIGINT REFERENCES practice_sessions(id) ON DELETE CASCADE,
    audio_url VARCHAR(255) NOT NULL,
    transcript TEXT,
    wpm_rate INTEGER,
    grammar_score INTEGER,
    pronunciation_score INTEGER,
    ai_feedback_json JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_feedback (
    id BIGSERIAL PRIMARY KEY,
    audio_recording_id BIGINT NOT NULL REFERENCES audio_recordings(id) ON DELETE CASCADE,
    transcript TEXT,
    azure_pronunciation_score NUMERIC,
    azure_accuracy_score NUMERIC,
    azure_fluency_score NUMERIC,
    azure_completeness_score NUMERIC,
    gemini_grammar_score NUMERIC,
    gemini_vocabulary_score NUMERIC,
    gemini_content_score NUMERIC,
    gemini_feedback TEXT,
    final_feedback TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS assignments (
    id BIGSERIAL PRIMARY KEY,
    instructor_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    prompt_text TEXT NOT NULL,
    level VARCHAR(50),
    evaluation_scale VARCHAR(20) NOT NULL DEFAULT '100-point',
    max_duration_seconds INTEGER DEFAULT 180,
    due_date TIMESTAMP,
    closed_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS assignment_submissions (
    id BIGSERIAL PRIMARY KEY,
    assignment_id BIGINT REFERENCES assignments(id) ON DELETE CASCADE,
    student_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    session_id BIGINT REFERENCES practice_sessions(id) ON DELETE SET NULL,
    audio_recording_id BIGINT REFERENCES audio_recordings(id) ON DELETE SET NULL,
    teacher_score NUMERIC,
    teacher_comment TEXT,
    reviewed_at TIMESTAMP,
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS manual_feedback (
    id BIGSERIAL PRIMARY KEY,
    submission_id BIGINT REFERENCES assignment_submissions(id) ON DELETE CASCADE,
    instructor_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vocabulary_collections (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    season VARCHAR(50) NOT NULL,
    level VARCHAR(20) NOT NULL DEFAULT 'C1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vocabulary_words (
    id BIGSERIAL PRIMARY KEY,
    collection_id BIGINT NOT NULL REFERENCES vocabulary_collections(id) ON DELETE CASCADE,
    word VARCHAR(255) NOT NULL,
    definition TEXT NOT NULL,
    example_sentence TEXT,
    pronunciation TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_known_words (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    word_id VARCHAR(40) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, word_id)
);

CREATE TABLE IF NOT EXISTS student_analytics (
    id BIGSERIAL PRIMARY KEY,
    student_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    avg_grammar_score NUMERIC,
    avg_pronunciation_score NUMERIC,
    avg_wpm INTEGER,
    total_practice_minutes INTEGER DEFAULT 0,
    recorded_date DATE DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS video_advertisements (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    video_url TEXT NOT NULL,
    thumbnail_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    start_date TIMESTAMP,
    end_date TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_topics_category ON topics(category);
CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON practice_sessions(user_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_recording ON practice_sessions(recording_url);
