
# SpeaKen — Deployment Guide

## 1. Project Architecture
SpeaKen consists of three main components:
- **Frontend:** React and Vite
- **Backend:** Node.js and Express
- **Database:** PostgreSQL (Neon / PostgreSQL 13+)

AI services:
- **Azure AI Speech:** speech and pronunciation assessment
- **Gemini API:** personalized grammar and vocabulary feedback

## 2. Frontend Deployment
The frontend is deployed using Netlify.
- **Production URL:** `https://speakken.netlify.app/`
- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `dist`

### Frontend Environment Variables
Configure the following variable in Netlify:
```env
VITE_API_URL=YOUR_BACKEND_API_URL

```

Replace `YOUR_BACKEND_API_URL` with the actual deployed backend URL.

## 3. Backend Deployment

The backend is deployed using Render.

### Backend Environment Variables

Configure the following variables in Render:

```env
PORT=3000
DATABASE_URL=YOUR_POSTGRESQL_CONNECTION_STRING
JWT_SECRET=YOUR_SECRET_KEY
AZURE_SPEECH_KEY=YOUR_AZURE_SPEECH_KEY
AZURE_SPEECH_REGION=YOUR_AZURE_SPEECH_REGION
GEMINI_API_KEY=YOUR_GEMINI_API_KEY

```

Use the exact environment variable names expected by the server code. Never commit real secrets to Git.

## 4. Database Deployment

Keep the production database separate from development.

* **Schema & ERD scope:** Apply `db/schema.sql` and keep `docs/ERD.md` aligned with the pre-code-freeze tables plus `user_known_words` (excluding `classes`, `class_members`, and `assignments.class_id`).

Before deployment:

1. Verify the database connection.
2. Apply the schema:
```bash
psql "$DATABASE_URL" -f db/schema.sql

```


3. Verify tables exist:
```bash
psql "$DATABASE_URL" -c "\dt"

```


4. Confirm the backend can read and write data.
5. Confirm production credentials are stored securely.

## 5. CORS Configuration

Allow requests from the deployed frontend domain:

```js
const corsOptions = {
  origin: [
    "http://localhost:5173",
    "[http://127.0.0.1:5173](http://127.0.0.1:5173)",
    "[https://speakken.netlify.app](https://speakken.netlify.app)"
  ],
  credentials: true
};

```

## 6. Deployment Verification

* [ ] Frontend opens successfully
* [ ] Backend API is accessible
* [ ] Frontend communicates with backend
* [ ] Registration works
* [ ] Login works
* [ ] Topics load correctly
* [ ] Audio recording works
* [ ] AI feedback is returned
* [ ] Practice results are saved in PostgreSQL
* [ ] Page refresh preserves authentication

## 7. Troubleshooting

* **CORS Error:** Check backend `corsOptions.origin` and confirm `https://speakken.netlify.app` is included.
* **API Connection Error:** Verify `VITE_API_URL` and confirm the Render service is running.
* **Database Connection Error:** Verify `DATABASE_URL` and Neon/PostgreSQL availability.
* **AI Analysis Error:** Verify Azure and Gemini environment variables and inspect backend logs.

## 8. Security

* Store secrets only in hosting environment variables.
* Keep `.env` out of Git.
* Use HTTPS for all deployed services.
* Do not expose private API keys in frontend code.
* Enforce authentication on protected endpoints.

## 9. Deployment Status

| Component | Platform | Status |
| --- | --- | --- |
| Frontend | Netlify | To be verified |
| Backend | Render | To be verified |
| Database | PostgreSQL | To be verified |
| AI Services | Azure Speech & Gemini | To be verified |

```

```
