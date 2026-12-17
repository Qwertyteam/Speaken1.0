# SpeaKen

SpeaKen is an AI-assisted English speaking practice platform intended to help learners practise speaking and review feedback on their performance.

## Team QWERTY

| Member | Responsibility |
|---|---|
| Assel | Project Manager |
| Kaussar | Frontend |
| Alsu | Database |
| Dilnaz | Backend |
| Joe Aliona de Sara | Backend (AI integration) |

## Technology stack

- Frontend: React and Vite
- Backend: Node.js and Express
- Database: PostgreSQL
- Speech and language services: Azure AI Speech and Gemini (when configured)

## Production

- Frontend: https://speakken.netlify.app/
- Backend API: https://speaken.onrender.com (the frontend calls it through the Netlify proxy `/api/*`)

## Demo accounts

Test accounts for the committee (not personal accounts):

| Role | E-mail | Password |
|---|---|---|
| Student | ... | ... |
| Instructor | ... | ... |
| Administrator | ... | ... |

## Screenshots

| Login | Practice setup |
|---|---|
| ![Login](docs/login.png) | ![Practice setup](docs/practice.png) |
| **Study phase** | **Progress** |
| ![Study phase](docs/study-phase.png) | ![Progress](docs/progress.png) |
| **Vocabulary** | **Profile** |
| ![Vocabulary](docs/vocabulary.png) | ![Profile](docs/profile.png) |

### AI feedback examples (100-point & IELTS)
| 100-point scale (1) | 100-point scale (2) |
|---|---|
| ![AI feedback 100-point 1](docs/feedback1.png) | ![AI feedback 100-point 2](docs/feedback2.png) |
| **100-point scale (3)** | **IELTS scale & detailed feedback** |
| ![AI feedback 100-point 3](docs/feedback3.png) | ![AI feedback IELTS detailed](docs/feedback4.png) |

## Repository structure and local setup

- `server/` — backend (Node.js, Express)
- `client/` — frontend (React, Vite)
- `db/` — PostgreSQL schema and seed data
- `docs/` — project documentation

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL

### Backend setup

```bash
git clone https://github.com/Qwerty-team/SpeaKen.git
cd SpeaKen
cp .env.example server/.env   # fill in PostgreSQL, JWT, Azure Speech and Gemini values
cd server
npm install
npm start                     # http://localhost:3000
```

Never commit `.env` or expose secrets.

### Frontend

```bash
cd client
npm install
npm run dev                   # http://localhost:5173
```

For a production build: `VITE_API_URL= npm run build`. The `client/public/_redirects` file proxies `/api/*` to the backend.

## Project documentation

- [Project Charter and MVP status](docs/CHARTER.md)
- [Software Requirements Specification](SRS.md)
- [Deployment Guide](docs/DEPLOY.md)
- [Architecture overview](docs/architecture.md)
- [Database ERD](docs/ERD.md)
- [API source reference](docs/API.md)
- [Production Beta test cases](docs/qa/test-cases.md)
- [MVP3 QA report](docs/qa/qa-report-mvp3.md)
- [Defect severity policy](docs/qa/defect-severity.md)
- [Architecture Decision Records](docs/adr/)
- [MVP3 defense plan](docs/MVP3-DEFENSE.md)

## Quality and release status

**MVP3 student-facing functional QA: PASS — 16/16 test cases, 0 FAIL, 0 BLOCKED, 0 NOT RUN.** This result is based on the Project Manager's confirmation that the production application and its student-facing functional workflows were checked and work correctly. GitHub issues #12 (login redirect) and #13 (AI feedback display) are closed. Retain sanitized screenshots, recordings, or dated test-session notes as supporting evidence.

Formal quantitative performance benchmarks, historical uptime, WCAG conformance, independent security audits, and load-capacity measurements are separate non-functional activities; this README does not claim those measurements as PASS without their reports.

## Beta release

The MVP3 Beta release is published: [SpeaKen MVP3 Beta — v0.3.0-beta](https://github.com/Qwerty-team/SpeaKen/releases/tag/v0.3.0-beta).
