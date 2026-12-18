# SpeaKen — Entity-Relationship Diagram

The diagram shows all tables of the SpeaKen PostgreSQL database, their columns and the relationships between them.
It is generated from [`db/schema.sql`](../db/schema.sql). PK = primary key, FK = foreign key, UK = unique.

![SpeaKen ERD](erd.png)

High-resolution vector version: [erd.svg](erd.svg).

## Diagram source (Mermaid)

GitHub draws this block as a diagram automatically.

```mermaid
erDiagram
  users ||--o{ practice_sessions : "records"
  topics |o--o{ practice_sessions : "is used in"
  users ||--o{ user_known_words : "learns"
  users ||--o{ password_reset_tokens : "resets password"
  users ||--o{ email_verification_tokens : "confirms e-mail"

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
    text feedback_summary
    jsonb strengths
    jsonb improvements
    text filler_words_notes
    timestamp updated_at
  }
  user_known_words {
    bigint user_id PK, FK
    varchar word_id PK "e.g. en-a1-2"
    timestamp created_at
  }
  password_reset_tokens {
    bigint id PK
    bigint user_id FK
    varchar token_hash UK
    timestamptz expires_at
    timestamptz used_at
    timestamptz created_at
  }
  email_verification_tokens {
    bigint id PK
    bigint user_id FK
    varchar token_hash UK
    timestamptz expires_at
    timestamptz created_at
  }
```

## Notes about the entities

| Entity | Comment |
|---|---|
| users | Student accounts. Only a bcrypt hash of the password is stored. |
| topics | Speaking topics with category and difficulty. Key facts and vocabulary are stored as JSON lists. |
| practice_sessions | The central entity: one row is one attempt with the recording, transcript, scores, words per minute and feedback. A session has either `overall_score` (0–100) or `overall_band` (0–9), depending on `evaluation_scale`. |
| user_known_words | Words a student marked as known. The words themselves live in the client code (`client/src/data/vocabulary.js`). |
| password_reset_tokens, email_verification_tokens | Only a hash of each token is stored, with its expiry time. |

## Integrity rules

- Deleting a user deletes their sessions, known words and tokens (`ON DELETE CASCADE`).
- Deleting a topic keeps the linked sessions and clears the link (`ON DELETE SET NULL`).
- `users.email` and `users.username` are unique.
