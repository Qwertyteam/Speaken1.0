# ADR-002: JWT authentication using an HTTP-only cookie

- **Status:** Accepted as a description of the current backend implementation; production behavior requires verification
- **Date:** 2026-12-05
- **Decision owners:** QWERTY team

## Context

SpeaKen requires authenticated student endpoints while keeping session credentials unavailable to ordinary browser JavaScript. The backend source uses JWT-based authentication and a cookie named `speaken_token`.

## Decision

The backend issues a JWT in an HTTP-only cookie after successful login. The source configuration sets a seven-day token expiry. Production cookie configuration uses `secure: true` and `sameSite: 'none'`; local development uses `sameSite: 'lax'`. Protected endpoints read and verify the cookie using the configured JWT secret. Frontend requests that depend on the cookie must send credentials.

## Consequences

- JavaScript cannot directly read the HTTP-only cookie, reducing exposure to token theft through ordinary script access.
- Cross-origin deployment requires correct CORS origin/credentials settings and browser-compatible cookie attributes.
- Logout must clear the cookie using matching attributes.
- Cookie presence alone does not prove the user session is valid; the client should restore auth state using the authenticated user endpoint.
- A mismatch between frontend origin, backend CORS configuration, cookie attributes, or auth-state handling can break the login journey.

## Security and verification

- Never log or commit JWTs, cookie values, passwords, or signing secrets.
- Confirm HTTPS in production and restrict allowed origins.
- Verify login, authenticated profile retrieval, logout, and refresh behavior in the deployed environment.
- The reported production test TC-04 failed when the Main Page appeared briefly and then returned to Login. The root cause is unknown; this ADR does not claim that cookie configuration is the cause.

## Evidence

Source review: `server/server.js` and [MVP3 production QA test cases](../qa/test-cases.md).
