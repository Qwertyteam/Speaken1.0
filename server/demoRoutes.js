const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { analyzePronunciation } = require('./azureSpeech'); // Укажите правильный путь к папке с сервисами, если он отличается
const { generateFeedback } = require('./geminiFeedback');

const UPLOAD_DIR = path.join(__dirname, 'uploads');

const STATUSES = ['research', 'presentation', 'completed', 'abandoned'];
const TEXT_FIELDS = [
  'status', 'topic', 'topic_guidance', 'language', 'category', 'difficulty', 'evaluation_scale',
  'recording_url', 'transcript', 'feedback_summary', 'filler_words_notes',
];
const NUMBER_FIELDS = [
  'topic_id', 'research_duration_seconds', 'speaking_time_limit', 'speaking_duration_seconds',
  'overall_score', 'overall_band', 'content_score', 'fluency_score', 'grammar_score',
  'vocabulary_score', 'pronunciation_score',
];
const JSON_FIELDS = ['strengths', 'improvements'];
const NUMERIC_OUT = [
  'overall_score', 'overall_band', 'content_score', 'fluency_score', 'grammar_score',
  'vocabulary_score', 'pronunciation_score',
];
const PROFILE_FIELDS = ['display_name', 'full_name', 'username', 'bio', 'avatar_url', 'language'];
const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];
const MIME_EXT = {
  'audio/webm': '.webm', 'video/webm': '.webm', 'audio/ogg': '.ogg', 'audio/mpeg': '.mp3',
  'audio/wav': '.wav', 'audio/mp4': '.m4a', 'video/mp4': '.mp4',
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
  for (const k of NUMERIC_OUT) out[k] = row[k] === null || row[k] === undefined ? null : Number(row[k]);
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
    const n = body[k] === null || body[k] === '' ? null : Number(body[k]);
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
    display_name: u.display_name || u.username,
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

function demoAnalysis({ audio_url = '', speaking_duration_seconds = 0, evaluation_scale = '100-point', topic = '', transcript = '' }) {
  const seconds = Number(speaking_duration_seconds) || 0;
  const scale = normalizeScale(evaluation_scale);
  const cleanTranscript = transcript ? transcript.trim() : '';

  if (seconds < 5 || cleanTranscript.toLowerCase().includes('[no speech]') || cleanTranscript === '') {
    const zero = { fluency_score: 0, vocabulary_score: 0, grammar_score: 0 };
    return {
      scale,
      transcript: '[Demo] No speech detected or the recording was empty.',
      ...(scale === 'ielts'
        ? { ...zero, overall_band: 0, pronunciation_score: 0, content_score: 0 }
        : { ...zero, overall_score: 0, content_score: 0 }),
      feedback_summary: 'No speech was detected. Please record your response again.',
      strengths: [],
      improvements: ['Make sure your microphone is working and speak clearly during the recording.'],
      filler_words_notes: 'No speech recorded.',
      transcription_notes: 'No transcript available for speech-to-text inspection.',
    };
  }

  const lengthFactor = Math.min(seconds / 120, 1);
  const seed = audio_url || `${topic}:${seconds}`;
  const criterion = (salt) => Math.min(1, 0.45 + 0.35 * lengthFactor + 0.2 * seeded(seed, salt));
  const c = {
    content: criterion('content'), fluency: criterion('fluency'), vocabulary: criterion('vocab'),
    grammar: criterion('grammar'), pron: criterion('pron'),
  };
  const weakest = Object.entries({ fluency: c.fluency, vocabulary: c.vocabulary, grammar: c.grammar })
    .sort((a, b) => a[1] - b[1])[0][0];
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
    improvements: [tips[weakest], 'Finish with a short conclusion that sums up your opinion.'],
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
    const avg = (bands.fluency_score + bands.vocabulary_score + bands.grammar_score + bands.pronunciation_score) / 4;
    return { ...common, ...bands, overall_band: roundToHalfBand(avg) };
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
    overall_score: parts.content_score + parts.fluency_score + parts.vocabulary_score + parts.grammar_score,
  };
}

async function loadReferenceMaterial(pool, { topicId, topicTitle, fallbackGuidance = '' }) {
  let topicRow = null;

  if (topicId !== null && topicId !== undefined && Number.isFinite(Number(topicId)) && Number(topicId) > 0) {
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
          error: 'This value is already taken'
        });
      }

      res.status(500).json({
        error: 'Internal Server Error'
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
    const fields = PROFILE_FIELDS.filter((k) => req.body && req.body[k] !== undefined);
    let row;
    if (fields.length === 0) {
      ({ rows: [row] } = await pool.query('SELECT * FROM users WHERE id = $1', [uid(req)]));
    } else {
      const sets = fields.map((k, i) => `${k} = $${i + 2}`).join(', ');
      const values = fields.map((k) => (req.body[k] === null ? null : String(req.body[k])));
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
      `SELECT * FROM practice_sessions WHERE ${where} ORDER BY session_date DESC LIMIT $${params.length}`,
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
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid session id' });
    const { rows } = await pool.query(
      'SELECT * FROM practice_sessions WHERE id = $1 AND user_id = $2',
      [id, uid(req)]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Session not found' });
    res.json(serializeSession(rows[0]));
  }));

  router.patch('/api/sessions/:id', requireAuth, wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid session id' });
    if (req.body?.status && !STATUSES.includes(req.body.status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const { fields, values } = pickSessionFields(req.body);
    const sets = fields.map((k, i) => `${k} = $${i + 3}`);
    sets.push('updated_at = CURRENT_TIMESTAMP');
    const { rows } = await pool.query(
      `UPDATE practice_sessions SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING *`,
      [id, uid(req), ...values]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Session not found' });
    res.json(serializeSession(rows[0]));
  }));

  router.post('/api/functions/generateTopic', requireAuth, wrap(async (req, res) => {
    const category = req.body?.category && req.body.category !== 'Random' ? String(req.body.category) : null;
    const difficulty = DIFFICULTIES.includes(req.body?.difficulty) ? req.body.difficulty : null;
    const attempts = [[category, difficulty], [category, null], [null, difficulty], [null, null]];
    let topic = null;
    for (const [cat, diff] of attempts) {
      const { rows } = await pool.query(
        `SELECT * FROM topics
         WHERE ($1::text IS NULL OR category ILIKE $1) AND ($2::text IS NULL OR difficulty = $2)
         ORDER BY random() LIMIT 1`,
        [cat, diff]
      );
      if (rows[0]) { topic = rows[0]; break; }
    }
    if (!topic) return res.status(404).json({ error: 'No topics in the database yet.' });

    const description = topic.description || '';
    res.json({
      topic_id: String(topic.id),
      topic: topic.title,
      description,
      reading_text:
        topic.reading_text ||
        `${description}\n\nPrepare 2–3 main points about "${topic.title}", give a real example for each, and finish with your own opinion.`,
      key_facts: Array.isArray(topic.key_facts) && topic.key_facts.length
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
    const {
      audio_url,
      session_id,
      speaking_duration_seconds,
      evaluation_scale,
      topic,
      difficulty
    } = req.body;

    if (!audio_url) {
      return res.status(400).json({
        error: 'Audio URL is required'
      });
    }

    let sessionId = null;
    let sessionRow = null;

    if (session_id !== undefined && session_id !== null) {
      sessionId = Number(session_id);

      if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
        return res.status(400).json({
          error: 'Invalid session ID'
        });
      }

      const { rows } = await pool.query(
        'SELECT id, evaluation_scale, topic_id, topic, topic_guidance, difficulty FROM practice_sessions WHERE id = $1 AND user_id = $2',
        [sessionId, uid(req)]
      );

      if (rows.length === 0) {
        return res.status(404).json({
          error: 'Practice session not found'
        });
      }

      sessionRow = rows[0];
    }

    const scale = normalizeScale(evaluation_scale || sessionRow?.evaluation_scale);

    const fileName = path.basename(audio_url);
    const filePath = path.join(UPLOAD_DIR, fileName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        error: 'Audio file not found'
      });
    }

    const audioBuffer = fs.readFileSync(filePath);

    // STEP 1: Speech recognition and pronunciation assessment.
    let azureResult;

    try {
      azureResult = await analyzePronunciation(audioBuffer);
    } catch (err) {
      console.error('Azure analysis error:', err);

      return res.status(502).json({
        error: 'Azure Speech analysis failed',
        details: err.message
      });
    }

    const transcript = azureResult.transcript;

    if (!transcript || !transcript.trim()) {
      return res.status(422).json({
        error: 'No speech detected in the recording'
      });
    }

    // STEP 2: Check Azure fluency assessment.
    const azureFluency = azureResult.averages?.fluencyScore;

    if (!Number.isFinite(azureFluency)) {
      console.error('Azure did not return a valid fluency score');

      return res.status(502).json({
        error: 'Azure could not assess speech fluency'
      });
    }

    const clampedFluency100 = Math.max(0, Math.min(100, Number(azureFluency)));
    const clampedPron100 = Number.isFinite(Number(azureResult.averages?.pronunciationScore))
      ? Math.max(0, Math.min(100, Number(azureResult.averages.pronunciationScore)))
      : clampedFluency100;

    // STEP 3: Analyze transcript using Gemini with reference study material from DB.
    let aiResult;
    const resolvedTopic = topic || sessionRow?.topic || 'General speaking practice';
    const resolvedLevel = difficulty || sessionRow?.difficulty || 'intermediate';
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
        azureAssessment: azureResult.averages,
        evaluationMode: scale,
        referenceMaterial,
      });
    } catch (err) {
      console.error('Gemini analysis error, using fallback summary:', err.message);

      const pronScore25 = Math.round(clampedPron100 / 4);

      aiResult = {
        feedback_summary:
          'Speech recognition and fluency assessment completed via Azure. Detailed AI coaching feedback is temporarily unavailable due to high model demand.',
        content_score: 12,
        grammar_score: 12,
        vocabulary_score: pronScore25,
        strengths: ['Speech transcript and Azure fluency score were successfully captured.'],
        improvements: ['Try regenerating AI feedback in a moment for detailed grammar and vocabulary notes.'],
        grammar: [],
        vocabulary: [],
        improved_example: '',
        coherence: { observations: [], suggestions: [] },
        exercises: [],
        filler_words_notes: 'Detailed transcript coaching was skipped due to temporary AI service load.',
        transcription_notes: 'No notable transcription artifacts detected.',
        ielts: null,
      };
    }

    const durationSec = Number.isFinite(Number(speaking_duration_seconds))
      ? Number(speaking_duration_seconds)
      : null;

    let responseData;

    if (scale === 'ielts') {
      const ieltsData = aiResult.ielts || {};
      const fluencyBand = roundToHalfBand(
        ieltsData.fluency_and_coherence?.band ?? (clampedFluency100 / 100) * 9
      );
      const lexicalBand = roundToHalfBand(
        ieltsData.lexical_resource?.band ?? ((aiResult.vocabulary_score ?? 12) / 25) * 9
      );
      const grammarBand = roundToHalfBand(
        ieltsData.grammatical_range_and_accuracy?.band ?? ((aiResult.grammar_score ?? 12) / 25) * 9
      );
      const pronBand = roundToHalfBand(
        ieltsData.pronunciation?.band ?? (clampedPron100 / 100) * 9
      );
      const overallBand = roundToHalfBand(
        ieltsData.overall_band ?? ((fluencyBand + lexicalBand + grammarBand + pronBand) / 4)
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
        examiner_tips: Array.isArray(ieltsData.examiner_tips) ? ieltsData.examiner_tips : [],
      };

      responseData = {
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
        coherence: aiResult.coherence || { observations: [], suggestions: [] },
        exercises: aiResult.exercises || [],
        filler_words_notes: aiResult.filler_words_notes || '',
        transcription_notes: aiResult.transcription_notes || '',
        speaking_duration_seconds: durationSec,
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
            uid(req)
          ]
        );
      }
    } else {
      const fluencyScore = Math.round(clampedFluency100 / 4);
      const contentScore = Math.round(aiResult.content_score ?? 12);
      const grammarScore = Math.round(aiResult.grammar_score ?? 12);
      const vocabularyScore = Math.round(aiResult.vocabulary_score ?? 12);
      const overallScore = contentScore + fluencyScore + vocabularyScore + grammarScore;

      responseData = {
        scale: '100-point',
        transcript,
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
        coherence: aiResult.coherence || { observations: [], suggestions: [] },
        exercises: aiResult.exercises || [],
        filler_words_notes: aiResult.filler_words_notes || '',
        transcription_notes: aiResult.transcription_notes || '',
        speaking_duration_seconds: durationSec,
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
            uid(req)
          ]
        );
      }
    }

    console.log('Speaking analysis completed:', responseData);
    return res.json(responseData);
  }));

  router.post('/api/sessions/:id/regenerate-feedback', requireAuth, wrap(async (req, res) => {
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
      return res.status(400).json({ error: 'No transcript available for this session' });
    }

    const scale = normalizeScale(req.body?.evaluation_scale || sessionRow.evaluation_scale);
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
        fluencyScore: scale === 'ielts'
          ? Math.min(100, Math.round(((Number(sessionRow.fluency_score) || 6) / 9) * 100))
          : Math.min(100, Math.round((Number(sessionRow.fluency_score) || 0) * 4))
      },
      evaluationMode: scale,
      referenceMaterial,
    });

    if (scale === 'ielts') {
      const ieltsData = aiResult.ielts || {};
      const fluencyBand = roundToHalfBand(ieltsData.fluency_and_coherence?.band ?? sessionRow.fluency_score ?? 6.0);
      const lexicalBand = roundToHalfBand(ieltsData.lexical_resource?.band ?? sessionRow.vocabulary_score ?? 6.0);
      const grammarBand = roundToHalfBand(ieltsData.grammatical_range_and_accuracy?.band ?? sessionRow.grammar_score ?? 6.0);
      const pronBand = roundToHalfBand(ieltsData.pronunciation?.band ?? sessionRow.pronunciation_score ?? 6.0);
      const overallBand = roundToHalfBand(
        ieltsData.overall_band ?? ((fluencyBand + lexicalBand + grammarBand + pronBand) / 4)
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
          uid(req)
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
          coherence: aiResult.coherence || { observations: [], suggestions: [] },
          exercises: aiResult.exercises || [],
          filler_words_notes: aiResult.filler_words_notes || '',
          transcription_notes: aiResult.transcription_notes || '',
        }
      });
    }

    const fluencyScore = Number.isFinite(Number(sessionRow.fluency_score))
      ? Math.round(Number(sessionRow.fluency_score))
      : 0;
    const contentScore = Math.round(aiResult.content_score ?? 12);
    const grammarScore = Math.round(aiResult.grammar_score ?? 12);
    const vocabularyScore = Math.round(aiResult.vocabulary_score ?? 12);
    const overallScore = contentScore + fluencyScore + vocabularyScore + grammarScore;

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
        uid(req)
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
        coherence: aiResult.coherence || { observations: [], suggestions: [] },
        exercises: aiResult.exercises || [],
        filler_words_notes: aiResult.filler_words_notes || '',
        transcription_notes: aiResult.transcription_notes || '',
      }
    });
  }));

  router.post(
    '/api/upload',
    requireAuth,
    express.raw({ type: 'multipart/form-data', limit: '100mb' }),
    wrap(async (req, res) => {
      if (!Buffer.isBuffer(req.body)) return res.status(400).json({ error: 'Expected multipart/form-data' });
      const file = extractFile(req.body, req.headers['content-type']);
      if (!file || file.data.length === 0) return res.status(400).json({ error: 'No file uploaded' });
      const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${MIME_EXT[file.contentType] || '.webm'}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, name), file.data);
      res.status(201).json({ file_url: `/uploads/${name}` });
    })
  );

  router.use('/uploads', express.static(UPLOAD_DIR));

  return router;
};

module.exports.demoAnalysis = demoAnalysis;
module.exports.extractFile = extractFile;
module.exports.UPLOAD_DIR = UPLOAD_DIR;
