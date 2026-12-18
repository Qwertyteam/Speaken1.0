# SpeaKen API Reference — Source Review

**Reviewed:** 2026-12-05  
**Backend entry point:** `server/server.js`  
**Framework:** Express  
**Base URL:** (https://speaken.onrender.com)

> This reference records routes found in repository source. It is not generated OpenAPI/Swagger documentation and does not prove that the deployed backend currently exposes every route. Confirm the live base URL and run each request before treating this as a verified contract.

## Authentication

Authentication routes are defined in `server/server.js`.

| Method | Path | Authentication | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register an account |
| GET | `/api/auth/verify-email?token=...` | Public | Verify email token |
| POST | `/api/auth/forgot-password` | Public | Request password reset |
| POST | `/api/auth/reset-password` | Public | Set password using reset token |
| POST | `/api/auth/login` | Public | Validate credentials and set HTTP-only JWT cookie |
| GET | `/api/auth/me` | Authenticated | Return current user |
| PATCH | `/api/auth/me` | Authenticated | Update profile fields |
| POST | `/api/auth/logout` | Public/session-clearing | Clear authentication cookie |
| GET | `/api/auth/google` | Public, if configured | Start Google OAuth |
| GET | `/api/auth/google/callback` | Public, if configured | Complete Google OAuth |

### Authentication notes

- The backend reads the `speaken_token` cookie and verifies its JWT using `JWT_SECRET`.
- The cookie is HTTP-only. In production the source configures `secure: true` and `sameSite: 'none'`; local mode uses `sameSite: 'lax'`.
- The JWT source configuration uses a seven-day expiry.
- Frontend requests that need cookie authentication must include credentials.
- Never include real cookie values, passwords, JWTs, or secrets in issue reports.

## Topics

| Method | Path | Authentication | Purpose |
|---|---|---|---|
| GET | `/api/v1/topics` | Public in source | List topics |
| GET | `/api/v1/topics/:id` | Public in source | Get one topic |

## Health and diagnostics

| Method | Path | Authentication | Purpose |
|---|---|---|---|
| GET | `/` | Public | Basic backend status response |
| GET | `/api/health` | Public | Query PostgreSQL and return health status |
| GET | `/api/debug/schema` | Authenticated | Inspect selected database columns |

Do not expose diagnostic routes publicly in a production environment unless the team has reviewed the security implications.

## Practice sessions and analysis

Routes are registered by `server/demoRoutes.js`.

| Method | Path | Authentication | Purpose |
|---|---|---|---|
| GET | `/api/sessions` | Authenticated | List current user's sessions; optional status and limit query |
| POST | `/api/sessions` | Authenticated | Create a practice session |
| GET | `/api/sessions/:id` | Authenticated | Read a session belonging to current user |
| PATCH | `/api/sessions/:id` | Authenticated | Update a session belonging to current user |
| POST | `/api/functions/generateTopic` | Authenticated | Select/generate a topic using stored topic data |
| POST | `/api/functions/analyzePresentation` | Authenticated | Analyze a previously uploaded audio file and generate feedback |

### Analysis flow (source-level)

1. Client supplies an audio URL/path and optional session/evaluation details to `/api/functions/analyzePresentation`.
2. Backend reads the audio from its local uploads directory.
3. Azure Speech performs speech recognition and pronunciation assessment.
4. Gemini generates transcript-based feedback.
5. Backend builds a response for the selected 100-point or IELTS-style scale.

**Important limitation:** the repository also contains a demo-analysis function that returns synthetic scores and a demo transcript. The production path must be verified to ensure real Azure/Gemini results are used and synthetic output is not presented as genuine assessment.

## Reports

| Method | Path | Authentication | Purpose |
|---|---|---|---|
| GET | `/api/v1/reports/export-csv` | Authenticated | Export the current user's own results as CSV |

## Recordings

| Method | Path | Authentication | Purpose |
|---|---|---|---|
| POST | `/api/upload` | Authenticated | Upload a recording |
| GET | `/uploads/:name` | Author only | Play a recording |

## Standard response and error handling

The source uses JSON responses for most API operations. Exact response schemas vary by route and should be captured in integration tests. Observed status classes include:
- `200` successful read/action;
- `201` session created;
- `204` logout completed;
- `400` invalid input;
- `401` unauthenticated or invalid credentials;
- `404` missing resource/audio;
- `409` duplicate registration data;
- `422` no speech detected;
- `502` external speech-analysis failure;
- `500` unexpected server/database failure.

## Required follow-up before calling this API documentation complete

- Confirm deployed backend base URL.
- Add request/response JSON examples for each route.
- Verify cookie-based auth and CORS with the production frontend.
- Add OpenAPI 3.1 specification and publish Swagger UI if required by the rubric.
- Add automated tests for authentication, topic listing, session ownership, and analysis error paths.
