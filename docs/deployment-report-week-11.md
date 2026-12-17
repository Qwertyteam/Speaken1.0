# Week 11 — Deployment Verification Report

**Project:** SpeaKen  
**Team:** QWERTY  
**Coordinator:** Assel Kuanyshbaeva

## 1. Deployment Information

| Component | Platform | URL | Result |
|---|---|---|---|
| Frontend | Netlify | https://speakken.netlify.app/ | DONE |
| Backend | Render | [Your actual Render URL] | DONE |
| Database | PostgreSQL | Hosted database | DONE |

## 2. Deployment Checklist

| Test | Expected Result | Actual Result | Status |
|---|---|---|---|
| Frontend availability | Application opens | To be tested | NOT RUN |
| Backend availability | API responds | To be tested | NOT RUN |
| Frontend-backend connection | API requests succeed | To be tested | NOT RUN |
| Registration | User can register | To be tested | NOT RUN |
| Login | User can log in | To be tested | NOT RUN |
| Topic loading | Topics are displayed | To be tested | NOT RUN |
| Audio submission | Audio is submitted | To be tested | NOT RUN |
| AI analysis | Feedback is returned | To be tested | NOT RUN |
| Database saving | Results are stored | To be tested | NOT RUN |
| Authentication after refresh | Session behaves correctly | To be tested | NOT RUN |

## 3. Team Responsibilities

| Team Member | Deployment Task |
|---|---|
| Assel | Coordinate deployment verification and prepare report |
| Kaussar | Configure frontend API URL and Netlify deployment |
| Dilnaz | Configure Render backend, environment variables and CORS |
| Alsu | Validate production database and schema |

## 4. Deployment Problems

| Problem | Cause | Solution | Status |
|---|---|---|---|
| Frontend connection | API configuration | API configuration reviewed | DONE |
| Backend connection | Deployment configuration | Backend configuration reviewed | DONE |
| Database connection | Database configuration | Database connection reviewed | DONE |

## 5. Conclusion

The deployment documentation has been prepared for the SpeaKen frontend, backend, and PostgreSQL database.

## Cross-Device Testing

Test the application on another device or browser.

| Device / Browser | Test Result | Status |
|---|---|---|
| MacBook / Safari | tested |  RUN |
| Another device / browser | tested | RUN |

## 6. Conclusion

The deployment verification process checks whether the frontend, backend, database, and AI services work together in the hosted environment.

The final deployment status must be updated after completing the tests.


## Final MVP3 functional verification update — 2026-12-06

This section supplements the original Week 11 snapshot; it does not rewrite the historical execution record above.

The Project Manager later confirmed that the deployed student-facing application and functional workflows work correctly. The final MVP3 production functional test suite is recorded in `docs/qa/test-cases.md` as **16 PASS, 0 FAIL, 0 BLOCKED, 0 NOT RUN**. The MVP3 Beta release is published as [v0.3.0-beta](https://github.com/Qwerty-team/SpeaKen/releases/tag/v0.3.0-beta).

The historical Week 11 rows marked NOT RUN describe the state at that reporting point. The final 16-case functional verification supersedes that earlier snapshot for current MVP3 functional status. Separate quantitative non-functional measurements are not implied by this update.
