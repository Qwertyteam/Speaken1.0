# SpeaKen — Entity-Relationship Diagram

The diagram shows the 16 tables of the SpeaKen PostgreSQL database, their columns and their relationships.
It matches [`db/schema.sql`](../db/schema.sql). `PK` = primary key, `FK` = foreign key, `UK` = unique.

![SpeaKen ERD](erd.png)

High-resolution vector version: [erd.svg](erd.svg).

## Diagram source (Mermaid)

```mermaid
erDiagram
  users ||--o{ refresh_tokens : "has"
  users ||--o{ email_verification_tokens : "confirms e-mail"
  users ||--o{ password_reset_tokens : "resets password"
  users ||--o{ practice_sessions : "records"
  topics |o--o{ practice_sessions : "is used in"
  users ||--o{ user_known_words : "learns"

  practice_sessions ||--o{ audio_recordings : "contains"
  audio_recordings ||--o{ ai_feedback : "receives"

  users ||--o{ assignments : "creates"
  assignments ||--o{ assignment_submissions : "receives"
  users ||--o{ assignment_submissions : "submits"
  practice_sessions ||--o{ assignment_submissions : "linked_to"
  audio_recordings |o--o{ assignment_submissions : "attached_to"
  assignment_submissions ||--o{ manual_feedback : "receives"
  users ||--o{ manual_feedback : "writes"

  vocabulary_collections ||--o{ vocabulary_words : "contains"
  users ||--o{ student_analytics : "summarized_by"

  users {
    bigint id PK
    varchar username UK
    varchar email UK
    varchar password_hash "bcrypt hash only"
    varchar role "STUDENT by default"
    boolean email_verified
    timestamptz email_verified_at
    varchar display_name
    varchar full_name
    text bio
    text avatar_url
    varchar language
    timestamp created_at
  }
  refresh_tokens {
    bigint id PK
    bigint user_id FK
    varchar token
    timestamp expires_at
    timestamp created_at
  }
  email_verification_tokens {
    bigint id PK
    bigint user_id FK
    varchar token_hash UK
    timestamptz expires_at
    timestamptz created_at
  }
  password_reset_tokens {
    bigint id PK
    bigint user_id FK
    varchar token_hash UK
    timestamptz expires_at
    timestamptz used_at
    timestamptz created_at
  }
  topics {
    bigint id PK
    varchar title
    varchar category
    varchar difficulty
    text description
    text reading_text
    jsonb key_facts
    jsonb vocabulary
    timestamp created_at
  }
  practice_sessions {
    bigint id PK
    bigint user_id FK
    bigint topic_id FK "nullable"
    timestamp session_date
    varchar status "research / presentation / completed"
    varchar topic
    text topic_guidance
    varchar language
    varchar category
    varchar difficulty
    int research_duration_seconds
    int speaking_time_limit
    int speaking_duration_seconds
    text recording_url
    text transcript
    varchar evaluation_scale "100-point / ielts"
    numeric overall_score "0-100"
    numeric overall_band "0-9"
    numeric content_score
    numeric fluency_score
    numeric grammar_score
    numeric vocabulary_score
    numeric pronunciation_score
    int words_per_minute
    text feedback
    text feedback_summary
    jsonb strengths
    jsonb improvements
    text filler_words_notes
    timestamp updated_at
  }
  audio_recordings {
    bigint id PK
    bigint session_id FK
    varchar audio_url
    text transcript
    int wpm_rate
    int grammar_score
    int pronunciation_score
    jsonb ai_feedback_json
    timestamp created_at
  }
  ai_feedback {
    bigint id PK
    bigint audio_recording_id FK
    text transcript
    numeric azure_pronunciation_score
    numeric azure_accuracy_score
    numeric azure_fluency_score
    numeric azure_completeness_score
    numeric gemini_grammar_score
    numeric gemini_vocabulary_score
    numeric gemini_content_score
    text gemini_feedback
    text final_feedback
    timestamp created_at
  }
  assignments {
    bigint id PK
    bigint instructor_id FK
    varchar title
    text prompt_text
    varchar level
    varchar evaluation_scale
    int max_duration_seconds
    timestamp due_date
    timestamp closed_at
    timestamp created_at
  }
  assignment_submissions {
    bigint id PK
    bigint assignment_id FK
    bigint student_id FK
    bigint session_id FK
    bigint audio_recording_id FK
    numeric teacher_score
    text teacher_comment
    timestamp reviewed_at
    timestamp submitted_at
  }
  manual_feedback {
    bigint id PK
    bigint submission_id FK
    bigint instructor_id FK
    text comment_text
    timestamp created_at
  }
  vocabulary_collections {
    bigint id PK
    varchar title
    text description
    varchar season
    varchar level
    timestamp created_at
  }
  vocabulary_words {
    bigint id PK
    bigint collection_id FK
    varchar word
    text definition
    text example_sentence
    text pronunciation
    timestamp created_at
  }
  user_known_words {
    bigint user_id PK, FK
    varchar word_id PK "e.g. en-a1-2"
    timestamp created_at
  }
  student_analytics {
    bigint id PK
    bigint student_id FK
    numeric avg_grammar_score
    numeric avg_pronunciation_score
    int avg_wpm
    int total_practice_minutes
    date recorded_date
  }
  video_advertisements {
    bigint id PK
    varchar title
    text description
    text video_url
    text thumbnail_url
    boolean is_active
    timestamp start_date
    timestamp end_date
    timestamp created_at
  }
```

## Tables

| Group | Table | Purpose |
|---|---|---|
| Accounts | `users` | All accounts; only a bcrypt hash of the password is stored |
| Accounts | `refresh_tokens` | Refresh tokens |
| Accounts | `email_verification_tokens` | E-mail confirmation links |
| Accounts | `password_reset_tokens` | Password reset links |
| Practice | `topics` | Speaking topics with reading text, key facts and vocabulary |
| Practice | `practice_sessions` | Practice attempts with transcript, scores and AI feedback |
| Practice | `audio_recordings` | Audio recordings and quick metrics |
| Practice | `ai_feedback` | Azure and Gemini evaluations |
| Assignments | `assignments` | Speaking assignments |
| Assignments | `assignment_submissions` | Submitted assignments |
| Assignments | `manual_feedback` | Written comments on submissions |
| Vocabulary | `vocabulary_collections` | Vocabulary sets |
| Vocabulary | `vocabulary_words` | Words inside collections |
| Vocabulary | `user_known_words` | Words marked as known by users |
| Analytics | `student_analytics` | Daily aggregated student metrics |
| Media | `video_advertisements` | Video ad entries |

## Integrity rules

- Deleting a user deletes the user's sessions, tokens, submissions, analytics and known words (`ON DELETE CASCADE`).
- Deleting a topic keeps the linked sessions and clears `topic_id` (`ON DELETE SET NULL`).
- `users.email` and `users.username` are unique.
