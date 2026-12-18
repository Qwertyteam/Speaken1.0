const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { analyzePronunciation } = require('./azureSpeech');
const { generateFeedback } = require('./geminiFeedback');
const { speakingPace } = require('./speechPace');

const UPLOAD_DIR = path.join(__dirname, 'uploads');

const STATUSES = ['research', 'presentation', 'completed', 'abandoned'];

const TEXT_FIELDS = [
  'status', 'topic', 'topic_guidance', 'language', 'category', 'difficulty',
  'evaluation_scale', 'recording_url', 'transcript', 'feedback_summary',
  'filler_words_notes',
];

const NUMBER_FIELDS = [
  'topic_id', 'research_duration_seconds', 'speaking_time_limit',
  'speaking_duration_seconds', 'overall_score', 'overall_band',
  'content_score', 'fluency_score', 'grammar_score',
  'vocabulary_score', 'pronunciation_score', 'words_per_minute',
];

const JSON_FIELDS = ['strengths', 'improvements'];

const NUMERIC_OUT = [
  'overall_score', 'overall_band', 'content_score', 'fluency_score',
  'grammar_score', 'vocabulary_score', 'pronunciation_score',
];

const PROFILE_FIELDS = [
  'display_name', 'full_name', 'username', 'bio', 'avatar_url', 'language',
];

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];

const MIME_EXT = {
  'audio/webm': '.webm',
  'video/webm': '.webm',
  'audio/ogg': '.ogg',
  'audio/mpeg': '.mp3',
  'audio/wav': '.wav',
  'audio/mp4': '.m4a',
  'video/mp4': '.mp4',
};

function normalizeScale(rawScale) {
  const s = String(rawScale || '').toLowerCase().trim();

  if (s === 'ielts' || s === 'ielts-speaking' || s === 'band') {
    return 'ielts';
  }

  return '100-point';
}

function roundToHalfBand(value) {
  const num = Number(value);

  if (!Number.isFinite(num)) return 0;

  const clamped = Math.max(0, Math.min(9, num));
  return Math.round(clamped * 2) / 2;
}

function serializeSession(row) {
  const out = { ...row, id: String(row.id), created_date: row.session_date };

  for (const k of NUMERIC_OUT) {
    out[k] = row[k] === null || row[k] === undefined
      ? null
      : Number(row[k]);
  }

  delete out.user_id;
  return out;
}

function pickSessionFields(body = {}) {
  const fields = [];
  const values = [];

  for (const k of TEXT_FIELDS) {
    if (body[k] === undefined) continue;

    fields.push(k);
    values.push(body[k] === null ? null : String(body[k]));
  }

  for (const k of NUMBER_FIELDS) {
    if (body[k] === undefined) continue;

    const n = body[k] === null || body[k] === ''
      ? null
      : Number(body[k]);

    fields.push(k);
    values.push(Number.isFinite(n) ? n : null);
  }

  for (const k of JSON_FIELDS) {
    if (body[k] === undefined) continue;

    fields.push(k);
    values.push(JSON.stringify(Array.isArray(body[k]) ? body[k] : []));
  }

  return { fields, values };
}

function publicProfile(u) {
  return {
    id: String(u.id),
    email: u.email,
    username: u.username,
    display_name: u.display_name || '',
    full_name: u.full_name || '',
    bio: u.bio || '',
    avatar_url: u.avatar_url || '',
    language: u.language || 'English',
    created_date: u.created_at,
    role: u.role,
  };
}

function extractFile(body, contentTypeHeader) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentTypeHeader || '');

  if (!match) return null;

  const boundary = Buffer.from(`--${match[1] || match[2]}`);
  let start = body.indexOf(boundary);

  while (start !== -1) {
    const headerStart = start + boundary.length + 2;
    const headerEnd = body.indexOf('\r\n\r\n', headerStart);

    if (headerEnd === -1) return null;

    const headers = body.slice(headerStart, headerEnd).toString('utf8');
    const next = body.indexOf(boundary, headerEnd);

    if (next === -1) return null;

    if (/filename=/i.test(headers)) {
      const ct = /content-type:\s*([^\r\n;]+)/i.exec(headers);

      return {
        contentType: ct ? ct[1].trim().toLowerCase() : 'application/octet-stream',
        data: body.slice(headerEnd + 4, next - 2),
      };
    }

    start = next;
  }

  return null;
}

function seeded(seedText, salt) {
  let h = 2166136261;

  for (const ch of `${seedText}:${salt}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }

  return ((h >>> 0) % 1000) / 1000;
}

function demoAnalysis({
  audio_url = '',
  speaking_duration_seconds = 0,
  evaluation_scale = '100-point',
  topic = '',
  transcript = '',
}) {
  const seconds = Number(speaking_duration_seconds) || 0;
  const scale = normalizeScale(evaluation_scale);
  const cleanTranscript = transcript ? transcript.trim() : '';

  if (
    seconds < 5 ||
    cleanTranscript.toLowerCase().includes('[no speech]') ||
    cleanTranscript === ''
  ) {
    const zero = {
      fluency_score: 0,
      vocabulary_score: 0,
      grammar_score: 0,
    };

    return {
      scale,
      transcript: '[Demo] No speech detected or the recording was empty.',
      ...(scale === 'ielts'
        ? { ...zero, overall_band: 0, pronunciation_score: 0, content_score: 0 }
        : { ...zero, overall_score: 0, content_score: 0 }),
      feedback_summary: 'No speech was detected. Please record your response again.',
      strengths: [],
      improvements: [
        'Make sure your microphone is working and speak clearly during the recording.',
      ],
      filler_words_notes: 'No speech recorded.',
      transcription_notes: 'No transcript available for speech-to-text inspection.',
    };
  }

  const lengthFactor = Math.min(seconds / 120, 1);
  const seed = audio_url || `${topic}:${seconds}`;

  const criterion = (salt) =>
    Math.min(1, 0.45 + 0.35 * lengthFactor + 0.2 * seeded(seed, salt));

  const c = {
    content: criterion('content'),
    fluency: criterion('fluency'),
    vocabulary: criterion('vocab'),
    grammar: criterion('grammar'),
    pron: criterion('pron'),
  };

  const weakest = Object.entries({
    fluency: c.fluency,
    vocabulary: c.vocabulary,
    grammar: c.grammar,
  }).sort((a, b) => a[1] - b[1])[0][0];

  const tips = {
    fluency: 'Reduce long pauses — plan your next point while finishing the current one.',
    vocabulary: 'Use more topic-specific words from the vocabulary list in the research phase.',
    grammar: 'Watch verb tenses when you switch between past examples and present opinions.',
  };

  const common = {
    scale,
    transcript: '[Demo] Speech-to-text is in simulation mode.',
    feedback_summary:
      seconds >= 60
        ? `Good, well-developed answer on "${topic}". Your ideas were organised and you kept talking for ${Math.round(seconds)} seconds.`
        : `A solid start on "${topic}". Try to develop your ideas further — aim for 1–2 minutes of speaking.`,
    strengths: [
      'Clear structure with an introduction and main points',
      seconds >= 60 ? 'Kept speaking for a full minute or more' : 'Started confidently',
    ],
    improvements: [
      tips[weakest],
      'Finish with a short conclusion that sums up your opinion.',
    ],
    filler_words_notes: 'Filler-word detection will be available once speech-to-text is connected.',
    transcription_notes: 'Simulated transcript in demo mode.',
  };

  if (scale === 'ielts') {
    const band = (x) => roundToHalfBand(x * 9);

    const bands = {
      fluency_score: band(c.fluency),
      vocabulary_score: band(c.vocabulary),
      grammar_score: band(c.grammar),
      pronunciation_score: band(c.pron),
    };

    const avg = (
      bands.fluency_score +
      bands.vocabulary_score +
      bands.grammar_score +
      bands.pronunciation_score
    ) / 4;

    return {
      ...common,
      ...bands,
      overall_band: roundToHalfBand(avg),
    };
  }

  const pts = (x) => Math.round(x * 25);

  const parts = {
    content_score: pts(c.content),
    fluency_score: pts(c.fluency),
    vocabulary_score: pts(c.vocabulary),
    grammar_score: pts(c.grammar),
  };

  return {
    ...common,
    ...parts,
    overall_score:
      parts.content_score +
      parts.fluency_score +
      parts.vocabulary_score +
      parts.grammar_score,
  };
}

async function loadReferenceMaterial(
  pool,
  { topicId, topicTitle, fallbackGuidance = '' }
) {
  let topicRow = null;

  if (
    topicId !== null &&
    topicId !== undefined &&
    Number.isFinite(Number(topicId)) &&
    Number(topicId) > 0
  ) {
    const { rows } = await pool.query(
      'SELECT title, description, reading_text, key_facts, vocabulary FROM topics WHERE id = $1',
      [Number(topicId)]
    );

    topicRow = rows[0] || null;
  }

  if (!topicRow && topicTitle && String(topicTitle).trim()) {
    const cleanTitle = String(topicTitle).trim();

    const { rows } = await pool.query(
      'SELECT title, description, reading_text, key_facts, vocabulary FROM topics WHERE title = $1 LIMIT 1',
      [cleanTitle]
    );

    topicRow = rows[0] || null;
  }

  return {
    topic: topicRow?.title || topicTitle || 'General speaking practice',
    description: topicRow?.description || fallbackGuidance || '',
    readingText: topicRow?.reading_text || '',
    keyFacts: Array.isArray(topicRow?.key_facts) ? topicRow.key_facts : [],
    vocabulary: Array.isArray(topicRow?.vocabulary) ? topicRow.vocabulary : [],
  };
}

// A recording belongs to the user whose id is in its name: u<id>-<time>-<random>.webm
function recordingOwner(name) {
  return /^u([^-]+)-/.exec(name)?.[1] || null;
}

function getFileHash(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;

    return crypto
      .createHash('sha256')
      .update(fs.readFileSync(filePath))
      .digest('hex');
  } catch (err) {
    console.error('Could not calculate recording hash:', err.message);
    return null;
  }
}

function parseJsonArray(value) {
  if (Array.isArray(value)) return value;

  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

module.exports = function demoRoutes({ pool, requireAuth }) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const router = express.Router();
  const uid = (req) => req.user.id;

  const wrap = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error(`❌ ${req.method} ${req.path}:`, err.message);

      if (err.code === '23505') {
        return res.status(409).json({
          error: 'This value is already taken',
        });
      }

      res.status(500).json({
        error: 'Internal Server Error',
      });
    }
  };

  router.get('/api/health', wrap(async (req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  }));

  router.get('/api/debug/schema', requireAuth, wrap(async (req, res) => {
    const result = await pool.query(`
      SELECT
        table_name,
        column_name,
        data_type,
        is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN (
          'users',
          'topics',
          'practice_sessions',
          'audio_recordings'
        )
      ORDER BY table_name, ordinal_position
    `);

    res.json(result.rows);
  }));

  router.patch('/api/auth/me', requireAuth, wrap(async (req, res) => {
    const fields = PROFILE_FIELDS.filter(
      (k) => req.body && req.body[k] !== undefined
    );

    let row;

    if (fields.length === 0) {
      ({ rows: [row] } = await pool.query(
        'SELECT * FROM users WHERE id = $1',
        [uid(req)]
      ));
    } else {
      const sets = fields.map((k, i) => `${k} = $${i + 2}`).join(', ');
      const values = fields.map((k) =>
        req.body[k] === null ? null : String(req.body[k])
      );

      ({ rows: [row] } = await pool.query(
        `UPDATE users SET ${sets} WHERE id = $1 RETURNING *`,
        [uid(req), ...values]
      ));
    }

    res.json(publicProfile(row));
  }));

  router.get('/api/sessions', requireAuth, wrap(async (req, res) => {
    const params = [uid(req)];
    let where = 'user_id = $1';

    if (req.query.status) {
      params.push(String(req.query.status));
      where += ` AND status = $${params.length}`;
    }

    params.push(Math.min(Math.max(Number(req.query.limit) || 100, 1), 500));

    const { rows } = await pool.query(
      `SELECT * FROM practice_sessions
       WHERE ${where}
       ORDER BY session_date DESC
       LIMIT $${params.length}`,
      params
    );

    res.json(rows.map(serializeSession));
  }));

  router.post('/api/sessions', requireAuth, wrap(async (req, res) => {
    const body = { ...(req.body || {}) };

    body.status = body.status || 'research';
    body.evaluation_scale = normalizeScale(body.evaluation_scale);
    body.strengths = Array.isArray(body.strengths) ? body.strengths : [];
    body.improvements = Array.isArray(body.improvements) ? body.improvements : [];

    if (!STATUSES.includes(body.status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const { fields, values } = pickSessionFields(body);

    const cols = ['user_id', ...fields];
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');

    const { rows } = await pool.query(
      `INSERT INTO practice_sessions (${cols.join(', ')})
       VALUES (${placeholders})
       RETURNING *`,
      [uid(req), ...values]
    );

    res.status(201).json(serializeSession(rows[0]));
  }));

  router.get('/api/sessions/:id', requireAuth, wrap(async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid session id' });
    }

    const { rows } = await pool.query(
      'SELECT * FROM practice_sessions WHERE id = $1 AND user_id = $2',
      [id, uid(req)]
    );

    if (!rows[0]) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json(serializeSession(rows[0]));
  }));

  router.patch('/api/sessions/:id', requireAuth, wrap(async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid session id' });
    }

    if (req.body?.status && !STATUSES.includes(req.body.status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const { fields, values } = pickSessionFields(req.body);
    const sets = fields.map((k, i) => `${k} = $${i + 3}`);

    sets.push('updated_at = CURRENT_TIMESTAMP');

    const { rows } = await pool.query(
      `UPDATE practice_sessions
       SET ${sets.join(', ')}
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [id, uid(req), ...values]
    );

    if (!rows[0]) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json(serializeSession(rows[0]));
  }));

  router.post('/api/functions/generateTopic', requireAuth, wrap(async (req, res) => {
    const category =
      req.body?.category && req.body.category !== 'Random'
        ? String(req.body.category)
        : null;

    const difficulty = DIFFICULTIES.includes(req.body?.difficulty)
      ? req.body.difficulty
      : null;

    const attempts = [
      [category, difficulty],
      [category, null],
      [null, difficulty],
      [null, null],
    ];

    let topic = null;

    for (const [cat, diff] of attempts) {
      const { rows } = await pool.query(
        `SELECT * FROM topics
         WHERE ($1::text IS NULL OR category ILIKE $1)
           AND ($2::text IS NULL OR difficulty = $2)
         ORDER BY random()
         LIMIT 1`,
        [cat, diff]
      );

      if (rows[0]) {
        topic = rows[0];
        break;
      }
    }

    if (!topic) {
      return res.status(404).json({
        error: 'No topics in the database yet.',
      });
    }

    const description = topic.description || '';

    res.json({
      topic_id: String(topic.id),
      topic: topic.title,
      description,
      reading_text:
        topic.reading_text ||
        `${description}\n\nPrepare 2–3 main points about "${topic.title}", give a real example for each, and finish with your own opinion.`,
      key_facts:
        Array.isArray(topic.key_facts) && topic.key_facts.length
          ? topic.key_facts
          : [
              'Start with a short introduction of the topic.',
              'Support each point with an example from your own life.',
              'Finish with a clear conclusion.',
            ],
      vocabulary: Array.isArray(topic.vocabulary) ? topic.vocabulary : [],
    });
  }));

  router.post('/api/functions/analyzePresentation', requireAuth, wrap(async (req, res) => {
    const startedAt = Date.now();

    const {
      audio_url,
      session_id,
      speaking_duration_seconds,
      evaluation_scale,
      topic,
      difficulty,
    } = req.body;

    if (!audio_url) {
      return res.status(400).json({
        error: 'Audio URL is required',
      });
    }

    let sessionId = null;
    let sessionRow = null;

    if (session_id !== undefined && session_id !== null && session_id !== '') {
      sessionId = Number(session_id);

      if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
        return res.status(400).json({
          error: 'Invalid session ID',
        });
      }

      const { rows } = await pool.query(
        'SELECT * FROM practice_sessions WHERE id = $1 AND user_id = $2',
        [sessionId, uid(req)]
      );

      if (rows.length === 0) {
        return res.status(404).json({
          error: 'Practice session not found',
        });
      }

      sessionRow = rows[0];
    }

    const scale = normalizeScale(
      evaluation_scale || sessionRow?.evaluation_scale
    );

    const resolvedTopic =
      topic || sessionRow?.topic || 'General speaking practice';

    const resolvedLevel =
      difficulty || sessionRow?.difficulty || 'intermediate';

    const durationSec = Number.isFinite(Number(speaking_duration_seconds))
      ? Number(speaking_duration_seconds)
      : (sessionRow?.speaking_duration_seconds ?? null);

    // Remove query parameters before extracting the uploaded filename.
    const cleanAudioUrl = String(audio_url).split('?')[0];
    const fileName = path.basename(cleanAudioUrl);
    const filePath = path.join(UPLOAD_DIR, fileName);
    const fileOwner = recordingOwner(fileName);

    if (
      (fileOwner && fileOwner !== String(uid(req))) ||
      !fs.existsSync(filePath)
    ) {
      return res.status(404).json({
        error: 'Audio file not found',
      });
    }

    const FALLBACK_SUMMARY_PREFIX =
      'Speech recognition and fluency assessment completed via Azure. Detailed AI coaching feedback is temporarily unavailable';

    const currentAudioHash = getFileHash(filePath);

    // First, find saved analyses belonging to this user.
    const { rows: matchingSessions } = await pool.query(
      `SELECT *
       FROM practice_sessions
       WHERE user_id = $1
         AND transcript IS NOT NULL
         AND BTRIM(transcript) <> ''
         AND (
           recording_url = $2
           OR regexp_replace(
                split_part(recording_url, '?', 1),
                '^.*/',
                ''
              ) = $3
           OR ($4::bigint IS NOT NULL AND id = $4)
         )
       ORDER BY
         CASE WHEN id = $4 THEN 0 ELSE 1 END,
         updated_at DESC NULLS LAST,
         id DESC`,
      [uid(req), audio_url, fileName, sessionId]
    );

    // Compare file hashes with previous recordings of this user so re-uploads
    // or retries still match the existing analysis without creating duplicates.
    let hashMatchedSession = null;

    if (currentAudioHash) {
      const { rows: previousSessions } = await pool.query(
        `SELECT *
         FROM practice_sessions
         WHERE user_id = $1
           AND transcript IS NOT NULL
           AND BTRIM(transcript) <> ''
           AND recording_url IS NOT NULL
           AND BTRIM(recording_url) <> ''
         ORDER BY updated_at DESC NULLS LAST, id DESC
         LIMIT 100`,
        [uid(req)]
      );

      for (const previous of previousSessions) {
        const previousFileName = path.basename(
          String(previous.recording_url).split('?')[0]
        );

        if (!previousFileName || previousFileName === fileName) {
          continue;
        }

        const previousFilePath = path.join(UPLOAD_DIR, previousFileName);
        const previousOwner = recordingOwner(previousFileName);

        if (previousOwner && previousOwner !== String(uid(req))) {
          continue;
        }

        const previousHash = getFileHash(previousFilePath);

        if (previousHash && previousHash === currentAudioHash) {
          hashMatchedSession = previous;
          break;
        }
      }
    }

    if (hashMatchedSession) {
      const alreadyMatched = matchingSessions.some(
        (row) => Number(row.id) === Number(hashMatchedSession.id)
      );

      if (!alreadyMatched) {
        matchingSessions.push(hashMatchedSession);
      }
    }

    const readySession = matchingSessions.find((row) => {
      const hasScores =
        row.overall_score !== null ||
        row.overall_band !== null ||
        row.content_score !== null ||
        row.fluency_score !== null ||
        row.grammar_score !== null ||
        row.vocabulary_score !== null;

      const hasSavedFeedback =
        row.feedback_summary &&
        String(row.feedback_summary).trim() !== '';

      const isFallback =
        String(row.feedback_summary || '').startsWith(FALLBACK_SUMMARY_PREFIX);

      return hasScores && hasSavedFeedback && !isFallback;
    });

    // A saved analysis exists: return it without calling Azure/Gemini
    // and without creating a duplicate session in history.
    if (readySession) {
      const cachedDuration =
        durationSec ?? readySession.speaking_duration_seconds;

      const pace = speakingPace(
        readySession.transcript,
        cachedDuration
      );

      const paceData = {
        words_per_minute:
          pace?.words_per_minute ??
          readySession.words_per_minute ??
          null,
        pace: pace?.pace ?? null,
      };

      const cachedScale = normalizeScale(
        readySession.evaluation_scale || scale
      );

      const parsedStrengths = parseJsonArray(readySession.strengths);
      const parsedImprovements = parseJsonArray(readySession.improvements);

      // If a separate empty/duplicate session was passed in for the same recording,
      // remove that duplicate row and return the existing readySession.id.
      if (
        sessionId !== null &&
        Number(sessionId) !== Number(readySession.id)
      ) {
        await pool.query(
          'DELETE FROM practice_sessions WHERE id = $1 AND user_id = $2',
          [sessionId, uid(req)]
        );
      }

      const targetSessionId = readySession.id;

      const cachedPayload = {
        session_id: targetSessionId ? String(targetSessionId) : null,
        scale: cachedScale,
        transcript: readySession.transcript,

        overall_score:
          readySession.overall_score !== null
            ? Number(readySession.overall_score)
            : null,

        overall_band:
          readySession.overall_band !== null
            ? Number(readySession.overall_band)
            : null,

        content_score:
          readySession.content_score !== null
            ? Number(readySession.content_score)
            : null,

        fluency_score:
          readySession.fluency_score !== null
            ? Number(readySession.fluency_score)
            : null,

        vocabulary_score:
          readySession.vocabulary_score !== null
            ? Number(readySession.vocabulary_score)
            : null,

        grammar_score:
          readySession.grammar_score !== null
            ? Number(readySession.grammar_score)
            : null,

        pronunciation_score:
          readySession.pronunciation_score !== null
            ? Number(readySession.pronunciation_score)
            : null,

        pronunciation_percent: null,
        ielts: null,

        feedback_summary: readySession.feedback_summary,
        strengths: parsedStrengths,
        improvements: parsedImprovements,

        grammar: [],
        vocabulary: [],
        improved_example: '',
        coherence: {
          observations: [],
          suggestions: [],
        },
        exercises: [],

        filler_words_notes: readySession.filler_words_notes || '',
        transcription_notes: '',

        speaking_duration_seconds: cachedDuration,
        ...paceData,
      };

      console.log(
        `Returned saved feedback for ${fileName} from session ${readySession.id} in ${Date.now() - startedAt}ms`
      );

      return res.json(cachedPayload);
    }

    // No complete feedback was found.
    // Check whether a transcript and Azure assessment are already saved.
    const existingTranscriptRow = matchingSessions.find(
      (row) =>
        row.transcript &&
        String(row.transcript).trim() &&
        row.fluency_score !== null
    );

    let transcript;
    let clampedFluency100;
    let clampedPron100;
    let azureAverages;

    if (existingTranscriptRow) {
      transcript = existingTranscriptRow.transcript;

      const savedFluency = Number(existingTranscriptRow.fluency_score);
      const savedPron = Number(existingTranscriptRow.pronunciation_score);

      clampedFluency100 =
        scale === 'ielts'
          ? Math.max(0, Math.min(100, Math.round((savedFluency / 9) * 100)))
          : Math.max(0, Math.min(100, savedFluency * 4));

      clampedPron100 =
        Number.isFinite(savedPron) && savedPron > 0
          ? scale === 'ielts'
            ? Math.max(0, Math.min(100, Math.round((savedPron / 9) * 100)))
            : Math.max(0, Math.min(100, savedPron * 4))
          : clampedFluency100;

      azureAverages = {
        fluencyScore: clampedFluency100,
        pronunciationScore:
          Number.isFinite(savedPron) && savedPron > 0
            ? clampedPron100
            : null,
      };

      console.log(
        `Reused saved transcript for ${fileName} from session ${existingTranscriptRow.id}`
      );
    } else {
      const audioBuffer = fs.readFileSync(filePath);

      // STEP 1: Speech recognition and pronunciation assessment.
      let azureResult;
      const azureStart = Date.now();

      try {
        azureResult = await analyzePronunciation(audioBuffer);
      } catch (err) {
        console.error('Azure analysis error:', err);

        return res.status(502).json({
          error: 'Azure Speech analysis failed',
          details: err.message,
        });
      }

      console.log(
        `Azure recognition finished in ${Date.now() - azureStart}ms`
      );

      transcript = azureResult.transcript;

      if (!transcript || !transcript.trim()) {
        return res.status(422).json({
          error: 'No speech detected in the recording',
        });
      }

      // STEP 2: Check Azure fluency assessment.
      const azureFluency = azureResult.averages?.fluencyScore;

      if (!Number.isFinite(azureFluency)) {
        console.error('Azure did not return a valid fluency score');

        return res.status(502).json({
          error: 'Azure could not assess speech fluency',
        });
      }

      clampedFluency100 = Math.max(
        0,
        Math.min(100, Number(azureFluency))
      );

      clampedPron100 = Number.isFinite(
        Number(azureResult.averages?.pronunciationScore)
      )
        ? Math.max(
            0,
            Math.min(100, Number(azureResult.averages.pronunciationScore))
          )
        : clampedFluency100;

      azureAverages = azureResult.averages;
    }

    const pace = speakingPace(transcript, durationSec);

    const paceData = {
      words_per_minute: pace?.words_per_minute ?? null,
      pace: pace?.pace ?? null,
    };

    const initialFluency =
      scale === 'ielts'
        ? roundToHalfBand((clampedFluency100 / 100) * 9)
        : Math.round(clampedFluency100 / 4);

    const initialPron =
      scale === 'ielts'
        ? roundToHalfBand((clampedPron100 / 100) * 9)
        : null;

    if (sessionId === null) {
      const { rows: existingByAudio } = await pool.query(
        `SELECT id
         FROM practice_sessions
         WHERE user_id = $1
           AND (
             recording_url = $2
             OR regexp_replace(
                  split_part(COALESCE(recording_url, ''), '?', 1),
                  '^.*/',
                  ''
                ) = $3
           )
         ORDER BY updated_at DESC NULLS LAST, id DESC
         LIMIT 1`,
        [uid(req), audio_url, fileName]
      );

      if (existingByAudio[0]?.id) {
        sessionId = existingByAudio[0].id;
      }
    }

    if (sessionId === null) {
      const { rows: openSessionRows } = await pool.query(
        `SELECT id
         FROM practice_sessions
         WHERE user_id = $1
           AND ($2::text IS NULL OR topic = $2)
           AND status IN ('presentation', 'research')
         ORDER BY updated_at DESC NULLS LAST, id DESC
         LIMIT 1`,
        [uid(req), topic || null]
      );

      if (openSessionRows[0]?.id) {
        sessionId = openSessionRows[0].id;
      }
    }

    if (sessionId === null) {
      const { rows: recentAnySession } = await pool.query(
        `SELECT id
         FROM practice_sessions
         WHERE user_id = $1
           AND session_date > NOW() - INTERVAL '30 minutes'
         ORDER BY id DESC
         LIMIT 1`,
        [uid(req)]
      );

      if (recentAnySession[0]?.id) {
        sessionId = recentAnySession[0].id;
      }
    }

    if (sessionId !== null && !sessionRow) {
      const { rows: foundSession } = await pool.query(
        'SELECT * FROM practice_sessions WHERE id = $1 AND user_id = $2',
        [sessionId, uid(req)]
      );
      sessionRow = foundSession[0] || null;
    }

    if (sessionId !== null) {
      await pool.query(
        `UPDATE practice_sessions
         SET
           recording_url = $1,
           transcript = $2,
           fluency_score = $3,
           pronunciation_score = $4,
           speaking_duration_seconds = $5,
           words_per_minute = $6,
           evaluation_scale = $7,
           status = 'completed',
           updated_at = CURRENT_TIMESTAMP
         WHERE id = $8 AND user_id = $9`,
        [
          audio_url,
          transcript,
          initialFluency,
          initialPron,
          durationSec,
          paceData.words_per_minute,
          scale,
          sessionId,
          uid(req),
        ]
      );
    } else {
      const { rows: createdRows } = await pool.query(
        `INSERT INTO practice_sessions (
           user_id,
           topic,
           topic_guidance,
           difficulty,
           evaluation_scale,
           recording_url,
           transcript,
           fluency_score,
           pronunciation_score,
           speaking_duration_seconds,
           words_per_minute,
           status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'completed')
         RETURNING id`,
        [
          uid(req),
          resolvedTopic,
          sessionRow?.topic_guidance || '',
          resolvedLevel,
          scale,
          audio_url,
          transcript,
          initialFluency,
          initialPron,
          durationSec,
          paceData.words_per_minute,
        ]
      );

      sessionId = createdRows[0]?.id ?? null;
    }

    // STEP 3: Analyze transcript using Gemini with reference study material from DB.
    let aiResult;
    const geminiStart = Date.now();

    const referenceMaterial = await loadReferenceMaterial(pool, {
      topicId: sessionRow?.topic_id,
      topicTitle: resolvedTopic,
      fallbackGuidance: sessionRow?.topic_guidance || '',
    });

    try {
      aiResult = await generateFeedback({
        question: resolvedTopic,
        level: resolvedLevel,
        transcript,
        azureAssessment: azureAverages,
        evaluationMode: scale,
        referenceMaterial,
      });
    } catch (err) {
      console.error(
        'Gemini analysis error, using fallback summary:',
        err.message
      );

      const pronScore25 = Math.round(clampedPron100 / 4);

      aiResult = {
        feedback_summary:
          `${FALLBACK_SUMMARY_PREFIX} due to high model demand.`,
        content_score: 12,
        grammar_score: 12,
        vocabulary_score: pronScore25,
        strengths: [
          'Speech transcript and Azure fluency score were successfully captured.',
        ],
        improvements: [
          'Try regenerating AI feedback in a moment for detailed grammar and vocabulary notes.',
        ],
        grammar: [],
        vocabulary: [],
        improved_example: '',
        coherence: {
          observations: [],
          suggestions: [],
        },
        exercises: [],
        filler_words_notes:
          'Detailed transcript coaching was skipped due to temporary AI service load.',
        transcription_notes: 'No notable transcription artifacts detected.',
        ielts: null,
      };
    }

    console.log(
      `Gemini feedback finished in ${geminiStart ? Date.now() - geminiStart : 0}ms (total ${Date.now() - startedAt}ms)`
    );

    let responseData;

    if (scale === 'ielts') {
      const ieltsData = aiResult.ielts || {};

      const fluencyBand = roundToHalfBand(
        ieltsData.fluency_and_coherence?.band ??
          (clampedFluency100 / 100) * 9
      );

      const lexicalBand = roundToHalfBand(
        ieltsData.lexical_resource?.band ??
          ((aiResult.vocabulary_score ?? 12) / 25) * 9
      );

      const grammarBand = roundToHalfBand(
        ieltsData.grammatical_range_and_accuracy?.band ??
          ((aiResult.grammar_score ?? 12) / 25) * 9
      );

      const pronBand = roundToHalfBand(
        ieltsData.pronunciation?.band ??
          (clampedPron100 / 100) * 9
      );

      const overallBand = roundToHalfBand(
        ieltsData.overall_band ??
          (fluencyBand + lexicalBand + grammarBand + pronBand) / 4
      );

      const normalizedIelts = {
        overall_band: overallBand,

        fluency_and_coherence: {
          band: fluencyBand,
          comment: ieltsData.fluency_and_coherence?.comment || '',
        },

        lexical_resource: {
          band: lexicalBand,
          comment: ieltsData.lexical_resource?.comment || '',
        },

        grammatical_range_and_accuracy: {
          band: grammarBand,
          comment: ieltsData.grammatical_range_and_accuracy?.comment || '',
        },

        pronunciation: {
          band: pronBand,
          comment: ieltsData.pronunciation?.comment || '',
        },

        examiner_tips: Array.isArray(ieltsData.examiner_tips)
          ? ieltsData.examiner_tips
          : [],
      };

      responseData = {
        session_id: sessionId ? String(sessionId) : null,
        scale: 'ielts',
        transcript,

        overall_band: overallBand,
        overall_score: null,
        content_score: null,

        fluency_score: fluencyBand,
        vocabulary_score: lexicalBand,
        grammar_score: grammarBand,
        pronunciation_score: pronBand,

        ielts: normalizedIelts,

        feedback_summary: aiResult.feedback_summary || '',
        strengths: aiResult.strengths || [],
        improvements: aiResult.improvements || [],

        grammar: aiResult.grammar || [],
        vocabulary: aiResult.vocabulary || [],
        improved_example: aiResult.improved_example || '',

        coherence: aiResult.coherence || {
          observations: [],
          suggestions: [],
        },

        exercises: aiResult.exercises || [],
        filler_words_notes: aiResult.filler_words_notes || '',
        transcription_notes: aiResult.transcription_notes || '',

        speaking_duration_seconds: durationSec,
        ...paceData,
      };

      if (sessionId !== null) {
        await pool.query(
          `UPDATE practice_sessions
           SET
             recording_url = $1,
             transcript = $2,
             overall_score = NULL,
             overall_band = $3,
             content_score = NULL,
             fluency_score = $4,
             vocabulary_score = $5,
             grammar_score = $6,
             pronunciation_score = $7,
             feedback_summary = $8,
             strengths = $9,
             improvements = $10,
             filler_words_notes = $11,
             speaking_duration_seconds = $12,
             words_per_minute = $15,
             evaluation_scale = 'ielts',
             status = 'completed',
             updated_at = CURRENT_TIMESTAMP
           WHERE id = $13 AND user_id = $14`,
          [
            audio_url,
            transcript,
            overallBand,
            fluencyBand,
            lexicalBand,
            grammarBand,
            pronBand,
            responseData.feedback_summary,
            JSON.stringify(responseData.strengths || []),
            JSON.stringify(responseData.improvements || []),
            responseData.filler_words_notes,
            durationSec,
            sessionId,
            uid(req),
            paceData.words_per_minute,
          ]
        );
      }
    } else {
      const fluencyScore = Math.round(clampedFluency100 / 4);
      const contentScore = Math.round(aiResult.content_score ?? 12);
      const grammarScore = Math.round(aiResult.grammar_score ?? 12);
      const vocabularyScore = Math.round(aiResult.vocabulary_score ?? 12);

      const overallScore =
        contentScore +
        fluencyScore +
        vocabularyScore +
        grammarScore;

      responseData = {
        session_id: sessionId ? String(sessionId) : null,
        scale: '100-point',
        transcript,

        overall_score: overallScore,
        overall_band: null,

        content_score: contentScore,
        fluency_score: fluencyScore,
        vocabulary_score: vocabularyScore,
        grammar_score: grammarScore,
        pronunciation_score: null,

        pronunciation_percent: Number.isFinite(
          azureAverages?.pronunciationScore
        )
          ? Math.round(clampedPron100)
          : null,

        ielts: null,

        feedback_summary: aiResult.feedback_summary || '',
        strengths: aiResult.strengths || [],
        improvements: aiResult.improvements || [],

        grammar: aiResult.grammar || [],
        vocabulary: aiResult.vocabulary || [],
        improved_example: aiResult.improved_example || '',

        coherence: aiResult.coherence || {
          observations: [],
          suggestions: [],
        },

        exercises: aiResult.exercises || [],
        filler_words_notes: aiResult.filler_words_notes || '',
        transcription_notes: aiResult.transcription_notes || '',

        speaking_duration_seconds: durationSec,
        ...paceData,
      };

      if (sessionId !== null) {
        await pool.query(
          `UPDATE practice_sessions
           SET
             recording_url = $1,
             transcript = $2,
             overall_score = $3,
             overall_band = NULL,
             content_score = $4,
             fluency_score = $5,
             vocabulary_score = $6,
             grammar_score = $7,
             feedback_summary = $8,
             strengths = $9,
             improvements = $10,
             filler_words_notes = $11,
             speaking_duration_seconds = $12,
             words_per_minute = $15,
             evaluation_scale = '100-point',
             status = 'completed',
             updated_at = CURRENT_TIMESTAMP
           WHERE id = $13 AND user_id = $14`,
          [
            audio_url,
            transcript,
            overallScore,
            contentScore,
            fluencyScore,
            vocabularyScore,
            grammarScore,
            responseData.feedback_summary,
            JSON.stringify(responseData.strengths || []),
            JSON.stringify(responseData.improvements || []),
            responseData.filler_words_notes,
            durationSec,
            sessionId,
            uid(req),
            paceData.words_per_minute,
          ]
        );
      }
    }

    if (sessionId !== null) {
      await pool.query(
        `DELETE FROM practice_sessions
         WHERE user_id = $1
           AND id <> $2
           AND (
             recording_url = $3
             OR regexp_replace(
                  split_part(COALESCE(recording_url, ''), '?', 1),
                  '^.*/',
                  ''
                ) = $4
           )`,
        [uid(req), sessionId, audio_url, fileName]
      );
    }

    console.log('Speaking analysis completed:', responseData);

    return res.json(responseData);
  }));

  router.post(
    '/api/sessions/:id/regenerate-feedback',
    requireAuth,
    wrap(async (req, res) => {
      const id = Number(req.params.id);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid session id' });
      }

      const { rows } = await pool.query(
        'SELECT * FROM practice_sessions WHERE id = $1 AND user_id = $2',
        [id, uid(req)]
      );

      const sessionRow = rows[0];

      if (!sessionRow) {
        return res.status(404).json({ error: 'Session not found' });
      }

      if (!sessionRow.transcript || !sessionRow.transcript.trim()) {
        return res.status(400).json({
          error: 'No transcript available for this session',
        });
      }

      const scale = normalizeScale(
        req.body?.evaluation_scale || sessionRow.evaluation_scale
      );

      const referenceMaterial = await loadReferenceMaterial(pool, {
        topicId: sessionRow.topic_id,
        topicTitle: sessionRow.topic,
        fallbackGuidance: sessionRow.topic_guidance || '',
      });

      const aiResult = await generateFeedback({
        question: sessionRow.topic || 'General speaking practice',
        level: sessionRow.difficulty || 'intermediate',
        transcript: sessionRow.transcript,
        azureAssessment: {
          fluencyScore:
            scale === 'ielts'
              ? Math.min(
                  100,
                  Math.round(
                    ((Number(sessionRow.fluency_score) || 6) / 9) * 100
                  )
                )
              : Math.min(
                  100,
                  Math.round((Number(sessionRow.fluency_score) || 0) * 4)
                ),
        },
        evaluationMode: scale,
        referenceMaterial,
      });

      if (scale === 'ielts') {
        const ieltsData = aiResult.ielts || {};

        const fluencyBand = roundToHalfBand(
          ieltsData.fluency_and_coherence?.band ??
            sessionRow.fluency_score ??
            6.0
        );

        const lexicalBand = roundToHalfBand(
          ieltsData.lexical_resource?.band ??
            sessionRow.vocabulary_score ??
            6.0
        );

        const grammarBand = roundToHalfBand(
          ieltsData.grammatical_range_and_accuracy?.band ??
            sessionRow.grammar_score ??
            6.0
        );

        const pronBand = roundToHalfBand(
          ieltsData.pronunciation?.band ??
            sessionRow.pronunciation_score ??
            6.0
        );

        const overallBand = roundToHalfBand(
          ieltsData.overall_band ??
            (fluencyBand + lexicalBand + grammarBand + pronBand) / 4
        );

        const { rows: updatedRows } = await pool.query(
          `UPDATE practice_sessions
           SET
             overall_score = NULL,
             overall_band = $1,
             content_score = NULL,
             fluency_score = $2,
             vocabulary_score = $3,
             grammar_score = $4,
             pronunciation_score = $5,
             feedback_summary = $6,
             strengths = $7,
             improvements = $8,
             filler_words_notes = $9,
             evaluation_scale = 'ielts',
             updated_at = CURRENT_TIMESTAMP
           WHERE id = $10 AND user_id = $11
           RETURNING *`,
          [
            overallBand,
            fluencyBand,
            lexicalBand,
            grammarBand,
            pronBand,
            aiResult.feedback_summary || '',
            JSON.stringify(aiResult.strengths || []),
            JSON.stringify(aiResult.improvements || []),
            aiResult.filler_words_notes || '',
            id,
            uid(req),
          ]
        );

        return res.json({
          session: serializeSession(updatedRows[0]),
          evaluation: {
            scale: 'ielts',
            transcript: sessionRow.transcript,
            overall_band: overallBand,
            overall_score: null,
            content_score: null,
            fluency_score: fluencyBand,
            vocabulary_score: lexicalBand,
            grammar_score: grammarBand,
            pronunciation_score: pronBand,
            ielts: ieltsData,
            feedback_summary: aiResult.feedback_summary || '',
            strengths: aiResult.strengths || [],
            improvements: aiResult.improvements || [],
            grammar: aiResult.grammar || [],
            vocabulary: aiResult.vocabulary || [],
            improved_example: aiResult.improved_example || '',
            coherence: aiResult.coherence || {
              observations: [],
              suggestions: [],
            },
            exercises: aiResult.exercises || [],
            filler_words_notes: aiResult.filler_words_notes || '',
            transcription_notes: aiResult.transcription_notes || '',
          },
        });
      }

      const fluencyScore = Number.isFinite(
        Number(sessionRow.fluency_score)
      )
        ? Math.round(Number(sessionRow.fluency_score))
        : 0;

      const contentScore = Math.round(aiResult.content_score ?? 12);
      const grammarScore = Math.round(aiResult.grammar_score ?? 12);
      const vocabularyScore = Math.round(aiResult.vocabulary_score ?? 12);

      const overallScore =
        contentScore +
        fluencyScore +
        vocabularyScore +
        grammarScore;

      const { rows: updatedRows } = await pool.query(
        `UPDATE practice_sessions
         SET
           overall_score = $1,
           overall_band = NULL,
           content_score = $2,
           vocabulary_score = $3,
           grammar_score = $4,
           feedback_summary = $5,
           strengths = $6,
           improvements = $7,
           filler_words_notes = $8,
           evaluation_scale = '100-point',
           updated_at = CURRENT_TIMESTAMP
         WHERE id = $9 AND user_id = $10
         RETURNING *`,
        [
          overallScore,
          contentScore,
          vocabularyScore,
          grammarScore,
          aiResult.feedback_summary || '',
          JSON.stringify(aiResult.strengths || []),
          JSON.stringify(aiResult.improvements || []),
          aiResult.filler_words_notes || '',
          id,
          uid(req),
        ]
      );

      res.json({
        session: serializeSession(updatedRows[0]),
        evaluation: {
          scale: '100-point',
          transcript: sessionRow.transcript,
          overall_score: overallScore,
          overall_band: null,
          content_score: contentScore,
          fluency_score: fluencyScore,
          vocabulary_score: vocabularyScore,
          grammar_score: grammarScore,
          pronunciation_score: null,
          ielts: null,
          feedback_summary: aiResult.feedback_summary || '',
          strengths: aiResult.strengths || [],
          improvements: aiResult.improvements || [],
          grammar: aiResult.grammar || [],
          vocabulary: aiResult.vocabulary || [],
          improved_example: aiResult.improved_example || '',
          coherence: aiResult.coherence || {
            observations: [],
            suggestions: [],
          },
          exercises: aiResult.exercises || [],
          filler_words_notes: aiResult.filler_words_notes || '',
          transcription_notes: aiResult.transcription_notes || '',
        },
      });
    })
  );

  router.post(
    '/api/upload',
    requireAuth,
    express.raw({ type: 'multipart/form-data', limit: '100mb' }),
    wrap(async (req, res) => {
      if (!Buffer.isBuffer(req.body)) {
        return res.status(400).json({ error: 'Expected multipart/form-data' });
      }

      const file = extractFile(req.body, req.headers['content-type']);

      if (!file || file.data.length === 0) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      // Создаём постоянное имя на основе содержимого файла.
      // Одинаковое аудио у одного пользователя получит одинаковое имя.
      const hash = crypto
        .createHash('sha256')
        .update(file.data)
        .digest('hex');

      const extension = MIME_EXT[file.contentType] || '.webm';
      const name = `u${uid(req)}-${hash}${extension}`;
      const filePath = path.join(UPLOAD_DIR, name);

      // Записываем файл, только если его ещё нет.
      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, file.data);
      }

      console.log(`Uploaded recording: ${name}`);

      res.status(201).json({
        file_url: `/uploads/${name}`
      });
    })
  );

  // A recording is private: only its author can open it.
  router.get('/uploads/:name', requireAuth, wrap(async (req, res) => {
    const name = path.basename(req.params.name);
    const url = `/uploads/${name}`;
    const owner = recordingOwner(name);

    let allowed = owner === String(uid(req));

    if (!allowed) {
      const { rows } = await pool.query(
        `SELECT p.user_id
         FROM practice_sessions p
         WHERE p.recording_url = $1
           AND ($2::text IS NULL OR p.user_id::text = $2)
           AND p.user_id = $3
         LIMIT 1`,
        [
          url,
          owner,
          uid(req),
        ]
      );

      allowed = rows.length > 0;
    }

    // The same answer for "no access" and "no file", so nobody can guess which files exist.
    if (
      !allowed ||
      !fs.existsSync(path.join(UPLOAD_DIR, name))
    ) {
      return res.status(404).json({
        error: 'Recording not found',
      });
    }

    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(name, { root: UPLOAD_DIR });
  }));

  return router;
};

module.exports.demoAnalysis = demoAnalysis;
module.exports.extractFile = extractFile;
module.exports.UPLOAD_DIR = UPLOAD_DIR;
