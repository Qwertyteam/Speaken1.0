# SpeaKen database

PostgreSQL 13 or later. `schema.sql` matches the full 18-table Neon production schema (`public` schema), can be run many times safely, and also upgrades an older SpeaKen database.

```bash
psql "$DATABASE_URL" -f db/schema.sql
psql "$DATABASE_URL" -f db/seed.sql    # starter topics
```

## Tables

| Table | Purpose |
|---|---|
| `users` | Accounts, password hashes, roles and profile data |
| `refresh_tokens` | Refresh tokens used to renew user sessions |
| `email_verification_tokens` | Hashes of e-mail confirmation links |
| `password_reset_tokens` | Hashes of password reset links with expiry time |
| `topics` | Speaking topics with level, reading text, key facts and vocabulary |
| `practice_sessions` | One attempt: recording, transcript, scores, words per minute and feedback |
| `audio_recordings` | Stored audio records linked to practice sessions, with WPM and AI scores |
| `ai_feedback` | Detailed pronunciation (Azure) and content/grammar (Gemini) evaluation per audio recording |
| `vocabulary_collections` | Curated vocabulary sets by season and level |
| `vocabulary_words` | Individual words with definitions, examples and pronunciations |
| `user_known_words` | Words that a student marked as known |
| `assignments` | Speaking tasks for a class |
| `assignment_submissions` | Submitted practice sessions/audio recordings with the teacher's score and comment |
| `manual_feedback` | Written instructor comments attached to an assignment submission |
| `student_analytics` | Aggregated student progress snapshots over time |
| `video_advertisements` | Promotional/tutorial video entries with active status and schedule |

## Integrity rules

- Deleting a user deletes their tokens, sessions, classes, memberships, submissions, words and analytics (`ON DELETE CASCADE`).
- Deleting a topic clears `practice_sessions.topic_id`; deleting a session clears `assignment_submissions.session_id`; deleting an audio recording clears `assignment_submissions.audio_recording_id` (`ON DELETE SET NULL`).
- Deleting an instructor on `manual_feedback` sets `instructor_id` to `NULL` (`ON DELETE SET NULL`).
- E-mail, username and class `join_code` are unique.

## Tests

`server/tests/acceptance.test.js` checks every user story on an empty database created from `schema.sql`.
