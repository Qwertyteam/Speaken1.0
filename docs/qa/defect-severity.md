# SpeaKen — Defect Severity and Triage Policy

**Owner:** Assel, Project Manager  
**Applies to:** MVP3 Beta QA and release review  
**Last reviewed:** 2026-12-05

## Severity levels

| Severity | Definition | Examples | Release handling |
|---|---|---|---|
| Critical | System-wide outage, data loss/corruption, severe security exposure, or core product unusable for essentially all users | Production API unavailable for all users; exposed credentials; unrecoverable loss of user recordings | Stop release. Fix and retest before Beta. |
| Major | Core user journey or important feature is broken for a meaningful user group, with no acceptable workaround | Users cannot stay logged in; submitted audio produces no usable feedback | Fix before Beta or document explicit team acceptance with impact, workaround, owner, and due date. |
| Minor | Non-core function is impaired; a workaround exists and core journey remains usable | Incorrect nonessential label; layout issue on one secondary screen | May be deferred with owner and target date. |
| Trivial | Cosmetic or low-impact issue without functional consequence | Minor spacing, typo, icon alignment | May be placed in backlog. |

## Triage requirements

Every bug report should include:
1. A concise title and user impact.
2. Environment, browser/device, and build/deployment context.
3. Reproduction steps.
4. Expected and actual results.
5. Severity and affected component.
6. Related test case.
7. Sanitized screenshots/logs (never passwords, tokens, cookies, or API secrets).
8. Assignee and next action.

Severity is based on user/business impact, not how easy the fix appears. The PM may propose a severity, but the team confirms it during triage.

## Current MVP3 examples

- **Issue #12 — Login returns to Login after Main Page briefly appears:** proposed **Major**, because it interrupts the primary authenticated student journey. Root cause remains unknown; issue is open.
- **Issue #13 — AI feedback not displayed after audio submission:** originally triaged as **Major** and closed in GitHub on 2026-12-05. Production retest evidence for TC-10 is still required; issue closure alone does not establish a PASS.

## Release gate

No Critical issue may remain open for Beta. Major issues must be fixed and retested, or explicitly accepted by the project team with a documented workaround, risk owner, and due date. The QA test case must reflect the actual retest result.
