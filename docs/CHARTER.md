# SpeaKen — Project Charter and MVP Delivery Status

**Project:** SpeaKen — AI-Powered Speaking Learning Platform  
**Team:** QWERTY  
**Project Manager:** Assel  
**Current team:** Assel (PM), Kaussar (Frontend), Alsu (Database), Dilnaz (Backend)  
**Review date:** 2026-12-06  
**Status:** MVP3 student Beta functional scope completed

## 1. Project overview

SpeaKen is an English speaking practice platform. The project uses a React/Vite frontend, Node.js/Express backend, PostgreSQL database, Azure AI Speech, and Gemini integrations.

## 2. MVP2 assigned requirements

The following items were transcribed from the team's MVP2 Individual Tasks document. This section records assigned tasks rather than claiming to reproduce the original Charter's acceptance criteria.

| Requirement | Evidence / acceptance | Current status |
|---|---|---|
| Email verification | Account access and registration workflow checked by the Project Manager | PASS (team-confirmed) |
| Forgot password | Account-access workflow checked by the Project Manager | PASS (team-confirmed) |
| Three user feedbacks | Three genuine, documented user feedback responses | Evidence record to retain |
| Video advertisement promotion | Published advertisement video URL | Evidence link to retain |
| C1-level vocabulary collection (bonus) | C1-level vocabulary content available in the application | PASS (team-confirmed) |

## 3. MVP3 delivery status

| Deliverable | Evidence | Current status |
|---|---|---|
| Production frontend | https://speakken.netlify.app/ | Available |
| Registration | Production functional verification | PASS |
| Login and session | Production functional verification; issue #12 closed | PASS |
| AI feedback display | Production functional verification; issue #13 closed | PASS |
| Production QA cases | docs/qa/test-cases.md | 16/16 PASS (Project Manager confirmation) |
| QA report | docs/qa/qa-report-mvp3.md | Updated; 16 PASS, 0 FAIL, 0 BLOCKED, 0 NOT RUN |
| README | Root README.md | Updated |
| SRS | Root SRS.md | Version 1.4; student Beta functional requirements marked Done |
| API reference | docs/API.md | Source route reference available |
| Architecture decisions | docs/adr/ | Architecture decisions documented |
| Beta release | v0.3.0-beta | Published |

## 4. Quality gate

The Project Manager confirmed that the production application and student-facing MVP3 functionality work correctly. The 16 functional production test cases are recorded as PASS based on that confirmation. GitHub issues #12 (login redirect) and #13 (AI feedback display) are closed.

Formal quantitative non-functional measurements—such as latency benchmarks, long-term uptime, WCAG conformance, penetration testing, and load capacity—are separate from the functional test suite and are not claimed as measured PASS results in this report.

## 5. Evidence and project records

- Retain sanitized screenshots, recordings, or dated test notes for TC-01–TC-16.
- Keep genuine user-feedback records and the published promotional-video URL with the project evidence if they are required by the MVP2 rubric.
- Maintain deployment configuration and API documentation with the repository.
- The MVP3 Beta release is published: [v0.3.0-beta](https://github.com/Qwerty-team/SpeaKen/releases/tag/v0.3.0-beta).

## 6. Project Manager responsibilities

Assel coordinates the QA schedule, maintains test evidence and defect tracking, reconciles SRS/Charter/README status, confirms owners and due dates with team members, and prepares the Beta release review and final defense.

**Overall assessment (2026-12-06):** The MVP3 student-facing functional scope is completed and accepted by the team based on the Project Manager's production confirmation. All 16 functional test cases are PASS, and the Beta release is published. Quantitative non-functional audit results are not represented as completed measurements.
