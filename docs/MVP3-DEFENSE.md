# SpeaKen — MVP3 Final Defense Runbook

**Team:** QWERTY  
**Project Manager:** Assel  
**Duration:** 15 minutes  
**Purpose:** Demonstrate the completed student-facing Beta, explain functional QA evidence, show repository discipline, and answer questions.

## Run of show

| Time | Segment | Presenter focus | Evidence |
|---|---|---|---|
| 0:00–4:00 | Product demonstration | Student problem, target user, key journey, working screens | Live production URL; use a prepared backup recording only if permitted |
| 4:00–7:00 | Quality and testing | Test strategy, test cases, executed results, defects, severity | `docs/qa/test-cases.md`, `docs/qa/qa-report-mvp3.md`, GitHub issues |
| 7:00–10:00 | Repository and engineering | README, SRS, Charter, API reference, architecture, ADRs, branches/PRs and release | GitHub repository, PR #14, PR #16, Beta release |
| 10:00–15:00 | Q&A | Requirements, design choices, scope boundaries, risks, next steps | SRS, API reference, ADRs, issue tracker |

## Product demo checklist

- Open the production frontend: https://speakken.netlify.app/
- Use a prepared test account; never show a real password or personal data.
- Demonstrate the student-facing workflows included in MVP3.
- Keep a short screen recording or sanitized screenshots as a backup if course rules allow it.
- Do not present synthetic/demo output as a real Azure/Gemini assessment.

## Quality story

Explain the difference between source-code presence, deployed functionality, and acceptance-test results.

**Final functional QA status (2026-12-06):**
- TC-01–TC-16: PASS (16/16), based on the Project Manager's production confirmation.
- FAIL: 0.
- BLOCKED: 0.
- NOT RUN: 0.
- Issue #12 (login redirect): closed.
- Issue #13 (AI feedback display): closed.
- MVP3 Beta release: published as [v0.3.0-beta](https://github.com/Qwerty-team/SpeaKen/releases/tag/v0.3.0-beta).

The functional test results are team-confirmed. Formal quantitative performance benchmarks, long-term uptime, WCAG conformance, independent security audit, and load-capacity results are separate non-functional measurements and must not be described as completed unless their reports are available.

## Repository evidence to show

- Root `README.md` and `SRS.md`.
- `docs/CHARTER.md`.
- `docs/API.md` and `docs/architecture.md`.
- `docs/adr/` decision records.
- `docs/qa/test-cases.md`, `docs/qa/qa-report-mvp3.md`, and severity policy.
- PR #14 and PR #16.
- [SpeaKen MVP3 Beta release](https://github.com/Qwerty-team/SpeaKen/releases/tag/v0.3.0-beta).

## Likely Q&A

**Is the MVP3 student-facing functional scope complete?**  
Yes. The Project Manager confirmed that the production application and student-facing functional workflows work correctly. All 16 functional test cases are recorded as PASS.

**What does the 16/16 PASS result mean?**  
It records the team's manual production functional verification. The QA report and test-case log contain the test summary; sanitized supporting evidence should be retained with the project record.

**Are all non-functional requirements formally certified?**  
No. Numeric performance, long-term uptime, WCAG conformance, independent security audit, and load-capacity guarantees require separate measurements and are not claimed by the functional PASS result.

**What is included in the Beta scope?**  
The student-facing journey: account access, topic selection, speaking practice, audio workflow, AI feedback, and progress review. Instructor and administrator capabilities (classes, assignments, submission review, score override, CSV export and role management) were added after the Beta release and passed acceptance tests AT-06 and AT-12 to AT-15.

## Final message

SpeaKen's MVP3 student-facing Beta functionality has been completed and accepted by the team. The 16 functional test cases are recorded as PASS, the tracked login and AI-feedback issues are closed, and the Beta release is published. The team can demonstrate the deployed product and its supporting requirements, QA, and architecture documentation.
