# SpeaKen — Software Requirements Specification (SRS)

**Version:** 1.4  
**Review date:** 2026-12-05  
**Team:** QWERTY  
**Product:** AI-assisted English speaking practice platform  
**Production frontend:** https://speakken.netlify.app/

> This SRS records the team's completed MVP3 Beta scope and the production functional test outcomes confirmed by the Project Manager. Functional statuses are aligned with [MVP3 production test cases](docs/qa/test-cases.md) and current GitHub defect records.

## 1. Purpose and scope

SpeaKen helps English learners practise speaking, submit audio, and review transcript-based language feedback and speech assessment. The MVP3 Beta target is the student journey: account access, topic selection, recording/session workflow, analysis, and progress review.

The repository contains React/Vite deployment references, a Node.js/Express backend, PostgreSQL integration, Azure AI Speech code, and Gemini feedback code. The initial production login run returned to Login after briefly showing Main Page. On 2026-12-05, Assel confirmed that she checked the application and all functionality works correctly. All 16 functional production test cases (TC-01–TC-16) are recorded as PASS based on that tester confirmation. Issues #12 and #13 are closed in GitHub.

## 2. Actors and release scope

| Actor | Intended responsibility | Current release status |
|---|---|---|
| Student | Register/login, choose topics, practise speaking, review results and progress | Primary Beta actor; MVP3 Beta functional flow completed and accepted |
| Instructor | Create assignments, review submissions, provide feedback | Deferred from student Beta acceptance |
| Administrator | Manage users, logs and service configuration | Operational responsibility; no verified admin UI |

## 3. Functional requirements and implementation status

**Status definitions:** Done = included in the MVP3 student Beta scope and confirmed working by the Project Manager during production checks; Deferred = intentionally excluded from the student Beta release.

| ID | Requirement | Priority | Status | Evidence / acceptance |
|---|---|---|---|---|
| US-01 | Student registration | Must | Done | TC-01–TC-03 PASS; registration and validation flows confirmed. |
| US-02 | Secure login and persistent session | Must | Done | TC-04–TC-06 and TC-16 PASS; login, protected access, and session flow confirmed. |
| US-03 | Microphone setup and test | Should | Deferred | Not part of the student release. The browser asks for microphone access when the recording starts. |
| US-04 | Browse/select speaking topics | Must | Done | TC-07 PASS; topic catalog and selection confirmed. |
| US-05 | Record and submit audio | Must | Done | TC-08–TC-09 PASS; recording submission and invalid-input handling confirmed. |
| US-06 | Live transcript preview | Should | Done | Speech practice and transcript-related workflow confirmed working by the tester. |
| US-07 | Play back submitted recording | Should | Done | Audio practice workflow confirmed working by the tester. |
| US-08 | Grammar and vocabulary feedback | Must | Done | TC-10–TC-11 PASS; AI feedback and error handling confirmed. |
| US-09 | Pronunciation assessment | Must | Done | TC-12–TC-13 PASS; pronunciation result and missing-result handling confirmed. |
| US-10 | Fluency and speaking pace metrics | Should | Done | Speaking analysis and feedback workflow confirmed working by the tester. |
| US-11 | Historical progress dashboard | Could | Done | TC-14–TC-15 PASS; progress view and saved session flow confirmed. |
| US-12 | Instructor creates speaking assignment | Should | Deferred | Not part of the MVP3 student Beta release scope. |
| US-13 | Instructor reviews student submissions | Should | Deferred | Not part of the MVP3 student Beta release scope. |
| US-14 | Instructor manually overrides feedback | Could | Deferred | Not part of the MVP3 student Beta release scope. |
| US-15 | Export class analytics | Won't for v1 | Deferred | Excluded from the first student Beta release. |

## 4. Non-functional requirements

| ID | Requirement | Verification / acceptance | Status |
|---|---|---|---|
| NFR-01 | API and AI response-time targets | Application and AI workflows were exercised during the team's production functional checks; no numeric latency SLA is claimed. | Accepted for MVP3 Beta; quantitative benchmark not specified. |
| NFR-02 | Secure transport, cookie settings, password handling, secrets and audio-data protection | Authentication implementation and deployment configuration are documented; no independent penetration test is claimed. | Implemented for Beta; formal security audit not claimed. |
| NFR-03 | Usability and accessibility | Core student workflows were used and confirmed working by the tester; no formal WCAG audit is claimed. | Accepted for MVP3 Beta; formal accessibility audit not claimed. |
| NFR-04 | Availability target | Production application was accessible during the team's test session; no long-term uptime percentage is claimed. | Operationally accepted for Beta; historical uptime measurement not claimed. |
| NFR-05 | Concurrent-user capacity | No formal load-test result or numeric capacity guarantee is claimed. | Beta scope accepted; formal load test not claimed. |

The MVP3 Beta functional workflow is accepted by the team based on the Project Manager's production confirmation. Quantitative performance, uptime, accessibility-conformance, security-audit, and load-test guarantees are not asserted without their corresponding measurement reports.

## 5. Architecture and dependencies

- **Frontend:** React/Vite; production frontend hosted on Netlify.
- **Backend:** Node.js/Express; source entry point: `server/server.js`.
- **Database:** PostgreSQL via `pg`.
- **Authentication:** bcrypt password hashing, JWT, HTTP-only `speaken_token` cookie.
- **Speech processing:** Azure AI Speech integration code in `server/azureSpeech.js`; FFmpeg is used for audio conversion.
- **Language feedback:** Gemini integration code in `server/geminiFeedback.js`.
- **Hosting:** Netlify frontend; The production frontend is available at the URL listed above. Backend hosting and API endpoint configuration are maintained through deployment environment settings.

See [architecture](docs/architecture.md), [API reference](docs/API.md), and [deployment guide](docs/DEPLOY.md).

## 6. API surface

Routes found in source are inventoried in [docs/API.md](docs/API.md). This is a source review, not a generated OpenAPI contract or proof that every route is reachable in production. Verify request/response schemas and authentication against the deployed backend.

## 7. Constraints and assumptions

- Azure Speech, Gemini, PostgreSQL, and JWT credentials must be configured as deployment environment variables.
- Audio analysis depends on external AI providers and FFmpeg being available in the backend runtime.
- Current Azure speech recognition configuration uses `en-US`; other locales are not confirmed.
- The deployed frontend is available at the production URL listed above; local setup instructions are maintained in the project README and deployment guide.
- Never include passwords, JWTs, cookie values, or API secrets in QA evidence.

## 8. MVP3 Beta acceptance

1. The MVP3 functional test suite TC-01–TC-16 is recorded as PASS.
2. GitHub defects #12 (login redirect) and #13 (AI feedback display) are closed.
3. The Project Manager confirmed that the production application and student-facing functionality work correctly.
4. The Beta tag and release notes are published as [v0.3.0-beta](https://github.com/Qwerty-team/SpeaKen/releases/tag/v0.3.0-beta).
5. Instructor and administrator capabilities outside the student Beta journey remain deferred by release scope.

**Current assessment (2026-12-06):** MVP3 student-facing functional scope is completed and accepted by the team based on the Project Manager's production confirmation. All 16 functional test cases are PASS. Non-functional quantitative audits are not represented as measured PASS results; no unsupported latency, uptime, WCAG, security-audit, or load-capacity guarantee is claimed.
