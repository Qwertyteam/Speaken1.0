const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { call, reset, db, ai, bcrypt, student } = require('./harness');
const { extractFile, UPLOAD_DIR } = require('../demoRoutes');
const { generateFeedback } = require('../geminiFeedback');
const { speakingPace } = require('../speechPace');
const client = (file) => import(pathToFileURL(path.join(__dirname, '../../client/src', file)).href);

/* ---------- US-01 Registration ---------- */
const newUser = [/INSERT INTO users/, (p) => [{ id: 50, username: p[0], email: p[1], role: 'STUDENT' }]];

test('US-01 registers a valid user, hashes the password and opens a session', async () => {
  reset(newUser);
  const r = await call('POST', '/api/auth/register', { body: { email: ' New.User@Example.com ', password: 'Secret123' } });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.email, 'new.user@example.com');
  const saved = db.log.find((q) => /INSERT INTO users/.test(q.text)).params[2];
  assert.notEqual(saved, 'Secret123');
  assert.equal(await bcrypt.compare('Secret123', saved), true);
  assert.equal(r.cookies.speaken_token.httpOnly, true);
});
test('US-01 rejects an invalid e-mail', async () => {
  reset();
  const r = await call('POST', '/api/auth/register', { body: { email: 'wrong-email', password: 'Secret123' } });
  assert.equal(r.status, 400);
});
test('US-01 rejects a password shorter than 8 characters', async () => {
  reset();
  const r = await call('POST', '/api/auth/register', { body: { email: 'a@example.com', password: 'short' } });
  assert.equal(r.status, 400);
});
test('US-01 rejects an e-mail that is already registered', async () => {
  reset([/SELECT id FROM users WHERE email/, [{ id: 1 }]]);
  const r = await call('POST', '/api/auth/register', { body: { email: 'a@example.com', password: 'Secret123' } });
  assert.equal(r.status, 409);
});

/* ---------- US-02 Login and session ---------- */
const account = async () => [/password_hash.*FROM users WHERE email/, [{ ...student, password_hash: await bcrypt.hash('Secret123') }]];

test('US-02 logs in with correct credentials and sets an HTTP-only cookie', async () => {
  reset(await account());
  const r = await call('POST', '/api/auth/login', { body: { email: student.email, password: 'Secret123' } });
  assert.equal(r.status, 200);
  assert.equal(r.cookies.speaken_token.httpOnly, true);
  assert.equal('password_hash' in r.body.user, false);
});
test('US-02 rejects a wrong password', async () => {
  reset(await account());
  const r = await call('POST', '/api/auth/login', { body: { email: student.email, password: 'Wrong1234' } });
  assert.equal(r.status, 401);
  assert.equal(r.cookies.speaken_token, undefined);
});
test('US-02 blocks a protected resource without a session', async () => {
  reset();
  assert.equal((await call('GET', '/api/sessions')).status, 401);
});
test('US-02 rejects a forged session token', async () => {
  reset();
  assert.equal((await call('GET', '/api/auth/me', { cookie: 'speaken_token=a.b.c' })).status, 401);
});
test('US-02 restores the user from a valid session (page refresh)', async () => {
  reset();
  const r = await call('GET', '/api/auth/me', { user: student });
  assert.equal(r.body.email, student.email);
});
test('US-02 redirects only to internal pages after login', async () => {
  const { safeReturnTo } = await client('lib/returnTo.js');
  const at = (search) => { global.window = { location: { search } }; return safeReturnTo(); };
  assert.equal(at('?returnTo=/history'), '/history');
  assert.equal(at('?returnTo=//evil.example'), '/');
  assert.equal(at('?returnTo=https://evil.example'), '/');
  delete global.window;
});

/* ---------- US-04 Topics ---------- */
const topic = { id: 4, title: 'Work and Career', category: 'Business', description: 'Jobs', difficulty: 'intermediate' };

test('US-04 returns the topic catalogue', async () => {
  reset([/FROM topics$/, [topic]]);
  assert.deepEqual((await call('GET', '/api/v1/topics')).body, [topic]);
});
test('US-04 returns 404 for an unknown topic', async () => {
  reset();
  assert.equal((await call('GET', '/api/v1/topics/999')).status, 404);
});
test('US-04 widens the search when no topic matches the category and level', async () => {
  let n = 0;
  reset([/FROM topics WHERE \(\$1/, () => (++n < 3 ? [] : [topic])]);
  const r = await call('POST', '/api/functions/generateTopic', { user: student, body: { category: 'Travel', difficulty: 'advanced' } });
  assert.equal(r.body.topic, 'Work and Career');
  assert.equal(n, 3);
});

/* ---------- US-05 Recording and upload ---------- */
const multipart = (data) => Buffer.concat([
  Buffer.from('--XX\r\nContent-Disposition: form-data; name="file"; filename="a.webm"\r\nContent-Type: video/webm\r\n\r\n'),
  Buffer.from(data), Buffer.from('\r\n--XX--\r\n')]);
const mp = { 'content-type': 'multipart/form-data; boundary=XX' };

test('US-05 extracts the recording from the form data without changing it', () => {
  const f = extractFile(multipart('voice-bytes'), mp['content-type']);
  assert.equal(f.contentType, 'video/webm');
  assert.equal(f.data.toString(), 'voice-bytes');
});
test('US-05 stores a valid recording', async () => {
  reset();
  const r = await call('POST', '/api/upload', { user: student, headers: mp, body: multipart('voice-bytes') });
  assert.equal(r.status, 201);
  const file = path.join(UPLOAD_DIR, path.basename(r.body.file_url));
  assert.equal(fs.readFileSync(file, 'utf8'), 'voice-bytes');
  fs.unlinkSync(file);
});
test('US-05 lets only the author open a recording', async () => {
  const name = 'u7-1-unit.webm';
  fs.writeFileSync(path.join(UPLOAD_DIR, name), 'x');
  try {
    reset();
    assert.equal((await call('GET', `/uploads/${name}`)).status, 401);
    assert.equal((await call('GET', `/uploads/${name}`, { user: student })).file, path.join(UPLOAD_DIR, name));
    reset();
    assert.equal((await call('GET', `/uploads/${name}`, { user: { ...student, id: 8 } })).status, 404);
  } finally { fs.unlinkSync(path.join(UPLOAD_DIR, name)); }
});
test('US-05 does not analyse a recording of another student', async () => {
  const name = 'u8-1-unit.webm';
  fs.writeFileSync(path.join(UPLOAD_DIR, name), 'x');
  reset();
  try {
    const r = await call('POST', '/api/functions/analyzePresentation', { user: student, body: { audio_url: `/uploads/${name}` } });
    assert.equal(r.status, 404);
  } finally { fs.unlinkSync(path.join(UPLOAD_DIR, name)); }
});
test('US-05 rejects an empty recording', async () => {
  reset();
  const r = await call('POST', '/api/upload', { user: student, headers: mp, body: multipart('') });
  assert.equal(r.status, 400);
});

/* ---------- US-07 Vocabulary ---------- */
test('US-07 has words for all six levels and every word id is unique', async () => {
  const { VOCABULARY, LEVEL_ORDER } = await client('data/vocabulary.js');
  const words = LEVEL_ORDER.flatMap((l) => VOCABULARY[l].flatMap((t) => t.words));
  assert.deepEqual(LEVEL_ORDER, ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
  assert.equal(words.length, 72);
  assert.equal(new Set(words.map((w) => w.id)).size, 72);
  assert.ok(words.every((w) => w.word && w.meaning && w.example));
});
test('US-07 saves a known word for the current student', async () => {
  reset();
  const r = await call('PUT', '/api/vocabulary/known/a1-people-1', { user: student });
  assert.equal(r.status, 204);
  assert.deepEqual(db.log.find((q) => /user_known_words/.test(q.text) && /INSERT/.test(q.text)).params, [7, 'a1-people-1']);
});
test('US-07 rejects an invalid word id', async () => {
  reset();
  assert.equal((await call('PUT', '/api/vocabulary/known/bad_id!', { user: student })).status, 400);
});

/* ---------- US-08, US-09, US-10 Speech analysis ---------- */
const reply = (o) => () => ({ text: JSON.stringify(o) });
const ask = (mode) => generateFeedback({ question: 'Travel', level: 'B1', transcript: 'I goes to Almaty.', evaluationMode: mode });
const azureOk = async () => ({ transcript: 'I goes to Almaty.', averages: { fluencyScore: 88, pronunciationScore: 90 } });

async function analyze(scale, transcriptRules = []) {
  const name = `u7-${process.pid}-${Math.random()}.webm`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), 'x');
  reset(...transcriptRules);
  try {
    return await call('POST', '/api/functions/analyzePresentation', {
      user: student, body: { audio_url: `/uploads/${name}`, evaluation_scale: scale, topic: 'Travel', speaking_duration_seconds: 60 } });
  } finally { fs.unlinkSync(path.join(UPLOAD_DIR, name)); }
}

test('US-08 returns grammar fixes and keeps every score inside 0-25', async () => {
  ai.gemini = reply({ grammar_score: 99, vocabulary_score: -4, content_score: 18.4,
    grammar: [{ original: 'I goes', correction: 'I go', explanation: 'Subject-verb agreement' }, null] });
  const f = await ask('100-point');
  assert.deepEqual([f.grammar_score, f.vocabulary_score, f.content_score], [25, 0, 18]);
  assert.equal(f.grammar.length, 1);
  assert.equal(f.grammar[0].correction, 'I go');
});
test('US-08 reports an error when the AI answer is not valid JSON', async () => {
  ai.gemini = () => ({ text: 'not json' });
  await assert.rejects(ask('100-point'), /invalid JSON/);
});
test('US-08 keeps the session usable when Gemini is unavailable', async () => {
  ai.azure = azureOk;
  ai.gemini = () => { throw Object.assign(new Error('denied'), { status: 403 }); };
  const r = await analyze('100-point');
  assert.equal(r.status, 200);
  assert.match(r.body.feedback_summary, /temporarily unavailable/);
});
test('US-09 returns an IELTS pronunciation band in steps of 0.5', async () => {
  ai.azure = azureOk;
  ai.gemini = reply({ ielts: { fluency_and_coherence: { band: 6.5 }, lexical_resource: { band: 6 },
    grammatical_range_and_accuracy: { band: 5.5 }, pronunciation: { band: 6.6 } } });
  const r = await analyze('ielts');
  assert.equal(r.body.pronunciation_score, 6.5);
  assert.equal(r.body.overall_band, 6);
});
test('US-09 returns a clear error when Azure fails', async () => {
  ai.azure = async () => { throw new Error('quota'); };
  const r = await analyze('100-point');
  assert.equal(r.status, 502);
  assert.equal(r.body.error, 'Azure Speech analysis failed');
});
test('US-09 reports a silent recording instead of giving a score', async () => {
  ai.azure = async () => ({ transcript: ' ', averages: null });
  const r = await analyze('100-point');
  assert.equal(r.status, 422);
});
test('US-10 converts the Azure fluency score (0-100) to the 25-point criterion', async () => {
  ai.azure = azureOk;
  ai.gemini = reply({ content_score: 20, grammar_score: 18, vocabulary_score: 18 });
  const r = await analyze('100-point');
  assert.equal(r.body.fluency_score, 22);
  assert.equal(r.body.overall_score, 78);
});
test('US-10 does not invent a fluency score when Azure returns none', async () => {
  ai.azure = async () => ({ transcript: 'Hello there', averages: { fluencyScore: null } });
  assert.equal((await analyze('100-point')).status, 502);
});

test('US-10 calculates the speaking pace in words per minute', () => {
  const words = (n) => Array(n).fill('word').join(' ');
  assert.deepEqual(speakingPace(words(60), 30), { words_per_minute: 120, pace: 'normal' });
  assert.equal(speakingPace(words(80), 60).pace, 'slow');
  assert.equal(speakingPace(words(170), 60).pace, 'fast');
  assert.equal(speakingPace("I don't know.", 60).words_per_minute, 3);
  assert.equal(speakingPace(words(5), 2), null);
});
test('US-10 returns the pace together with the feedback', async () => {
  ai.azure = async () => ({ transcript: Array(130).fill('word').join(' '), averages: { fluencyScore: 80, pronunciationScore: 91 } });
  ai.gemini = reply({ content_score: 20, grammar_score: 18, vocabulary_score: 18 });
  const r = await analyze('100-point');
  assert.deepEqual([r.body.words_per_minute, r.body.pace, r.body.pronunciation_percent], [130, 'normal', 91]);
});

/* ---------- US-11 Progress ---------- */
test('US-11 lists only the sessions of the current student', async () => {
  reset([/FROM practice_sessions WHERE user_id/, [{ id: 5, user_id: 7, overall_score: '80', session_date: 'd' }]]);
  const r = await call('GET', '/api/sessions', { user: student, query: { status: 'completed', limit: '9999' } });
  assert.deepEqual(db.log.at(-1).params, [7, 'completed', 500]);
  assert.equal(r.body[0].overall_score, 80);
  assert.equal('user_id' in r.body[0], false);
});
test('US-11 hides a session that belongs to another student', async () => {
  reset();
  assert.equal((await call('GET', '/api/sessions/5', { user: student })).status, 404);
});
test('US-11 colours scores by level: green from 80%, amber from 60%, red below', async () => {
  const { scoreTextColor } = await client('lib/scoreColor.js');
  assert.deepEqual([80, 60, 59].map((s) => scoreTextColor(s)), ['text-emerald-600', 'text-amber-600', 'text-rose-600']);
  assert.equal(scoreTextColor(7.5, 9), 'text-emerald-600');
});

/* ---------- Export of own results ---------- */
test('Export: a student downloads the own results', async () => {
  reset([/FROM practice_sessions WHERE user_id/, [{ session_date: null, topic: 'Travel', evaluation_scale: 'ielts', overall_band: 6.5, words_per_minute: 120 }]]);
  const r = await call('GET', '/api/v1/reports/export-csv', { user: student });
  assert.deepEqual(db.log.at(-1).params, [7]);
  assert.match(r.body, /,Travel,ielts,6\.5,,,,,120\r\n$/);
});

