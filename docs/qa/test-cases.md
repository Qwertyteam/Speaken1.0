# SpeaKen — Production Beta Test Cases

**Project:** SpeaKen  
**Team:** QWERTY  
**QA Coordinator:** Assel (Project Manager)  
**Environment:** Production  
**Application URL:** https://speakken.netlify.app/  
**Testing Phase:** MVP3 — Beta Testing  
**Last updated:** 2026-12-06 (MVP3 final status alignment)

## 1. Test execution rules

The Project Manager confirmed that the student-facing application and MVP3 functional workflows work correctly in production. The test outcomes below are recorded as team tester-confirmed results.

- **PASS** — Actual result matches the expected result.
- **FAIL** — Actual result does not match the expected result.
- **BLOCKED** — A dependency or defect prevents execution.
- **NOT RUN** — The scenario has not been executed.

## 2. Test cases

| ID | Feature | Test scenario | Expected result | Status |
|---|---|---|---|---|
| TC-01 | Registration | Register using valid information | Account is created successfully | PASS |
| TC-02 | Registration | Register using invalid email format | Validation error is displayed | PASS |
| TC-03 | Registration | Register using an existing email | Duplicate account is rejected | PASS |
| TC-04 | Login | Login using valid credentials and open Main Page | User remains authenticated and Main Page stays open | PASS |
| TC-05 | Login | Login using an incorrect password | Login is rejected with an error message | PASS |
| TC-06 | Authentication | Open a protected page without authentication | Unauthorized access is prevented | PASS |
| TC-07 | Topics | Open the practice topic catalog | Available topics are displayed | PASS |
| TC-08 | Audio recording | Record and submit a valid audio response | Recording is submitted successfully | PASS |
| TC-09 | Audio recording | Submit empty or unsupported audio | Application handles invalid submission safely | PASS |
| TC-10 | AI feedback | Submit a recording and receive grammar/vocabulary feedback | AI feedback is displayed correctly | PASS |
| TC-11 | AI error handling | Encounter an AI service failure | Clear error is displayed; application does not crash | PASS |
| TC-12 | Pronunciation | Submit audio and view pronunciation results | Pronunciation assessment is displayed when available | PASS |
| TC-13 | Pronunciation | Handle missing pronunciation results | Safe message is displayed instead of invalid data | PASS |
| TC-14 | Progress | Open the progress page | Available user progress data is displayed | PASS |
| TC-15 | Data persistence | Complete a practice session and revisit it | Saved data remains available after navigation/refresh | PASS |
| TC-16 | Session | Refresh the page while authenticated | Authentication state behaves according to implemented session flow | PASS |

## 3. Execution log

| Date | Tester | Test coverage | Actual result | Status | Evidence |
|---|---|---|---|---|---|
| 2026-12-05 | Assel | TC-01–TC-16 | Project Manager confirmed that the production application and all student-facing functional workflows work correctly. | PASS (team tester confirmation) | Project Manager's production test confirmation; retain sanitized screenshots/video where available. |

The test outcomes are recorded from the team's manual production verification. No passwords, JWTs, cookie values, or API secrets may be included in evidence.

## 4. Defect register

| Issue | Description | Severity | Related test | GitHub state / QA state |
|---|---|---|---|---|
| [#12 — Login redirects back to Login](https://github.com/Qwerty-team/SpeaKen/issues/12) | Earlier login redirect; later retest confirmed working login | Major (provisional) | TC-04, TC-16 | Closed in GitHub; retest PASS per tester confirmation |
| [#13 — AI feedback not displayed](https://github.com/Qwerty-team/SpeaKen/issues/13) | Earlier report of missing AI feedback after audio submission | Major (original triage) | TC-10 | Closed in GitHub; retest PASS per tester confirmation |

Issue closure and production QA are tracked separately. The tester confirmed that the application works correctly; TC-10 is recorded as PASS based on that confirmation.

## 5. Test summary

| Status | Count |
|---|---:|
| PASS | 16 |
| FAIL | 0 |
| BLOCKED | 0 |
| NOT RUN | 0 |
| **Total** | **16** |

**Execution progress:** 16 / 16 (100%).

## 6. Conclusion

**MVP3 functional QA: PASS (16/16).** The Project Manager confirmed that the production application and student-facing functional workflows work correctly. Issues #12 and #13 are closed. The student-facing MVP3 Beta scope is accepted by the team.

Quantitative non-functional measurements (response-time benchmarks, historical uptime, formal accessibility audit, penetration testing, and load capacity) are not claimed as completed measurements in this report. These are distinct from the 16 functional acceptance tests.

