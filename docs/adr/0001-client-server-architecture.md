# ADR-001: Client-server architecture for SpeaKen

- **Status:** Accepted as current implementation description; deployment verification pending
- **Date:** 2026-12-05
- **Decision owners:** QWERTY team

## Context
SpeaKen needs a browser-based speaking practice interface, an API layer for authentication and practice workflows, persistent relational storage, and external AI services for speech/language assessment.

## Decision
Use a React/Vite frontend, a Node.js/Express backend, PostgreSQL for persistent application data, Azure AI Speech for speech recognition/pronunciation assessment, and Gemini for transcript-based language feedback. The frontend is hosted on Netlify; the backend is intended to run on Render.

## Consequences
- Frontend and backend can be deployed independently.
- Authentication, CORS, cookie credentials, and environment configuration must be coordinated across deployments.
- Azure/Gemini availability, quotas, latency, and costs affect the analysis flow.
- AI provider failures need explicit user-facing error handling and must not be disguised as real scores.
- The deployed backend URL and end-to-end service health must be verified before Beta acceptance.

## Evidence
Repository source: `server/server.js`, `server/demoRoutes.js`, `server/azureSpeech.js`, `server/geminiFeedback.js`, and `docs/architecture.md`.
