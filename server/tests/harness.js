// Test harness: loads the real server code and replaces only the external packages
// (Express, PostgreSQL, Azure, Gemini, e-mail) with small in-memory doubles.
// No npm install, database, network or API keys are needed:  npm test
// With TEST_DATABASE_URL the PostgreSQL double is not used and the tests work with a real, EMPTY database.
const Module = require('module');
const crypto = require('crypto');
const path = require('path');

process.env.JWT_SECRET = 'unit-test-secret';
process.env.GEMINI_API_KEY = 'unit-test-key';
process.env.AZURE_SPEECH_KEY = 'unit-test-key';
process.env.AZURE_SPEECH_REGION = 'unit-test-region';
delete process.env.GOOGLE_CLIENT_ID;

/* ---- Express double: keeps the routes so that a test can call them ---- */
function makeRouter() {
  const routes = [];
  const r = { routes };
  for (const m of ['get', 'post', 'put', 'patch', 'delete'])
    r[m] = (url, ...handlers) => { routes.push({ m: m.toUpperCase(), url, handlers }); return r; };
  r.use = (...a) => { for (const x of a) if (x && x.routes) routes.push(...x.routes); return r; };
  r.listen = () => r;
  r.set = () => r;
  return r;
}
let app;
const express = () => { app = makeRouter(); return app; };
express.Router = makeRouter;
const pass = () => (req, res, next) => next();
Object.assign(express, { json: pass, raw: pass, static: pass });

/* ---- PostgreSQL double: a test registers [regex, rows | function] answers ---- */
const db = { rules: [], log: [] };
async function query(sql, params = []) {
  const text = String(sql).replace(/\s+/g, ' ').trim();
  db.log.push({ text, params });
  for (const [re, answer] of db.rules) {
    if (re.test(text)) {
      const rows = typeof answer === 'function' ? await answer(params, text) : answer;
      return { rows };
    }
  }
  return { rows: [] };
}
const real = process.env.TEST_DATABASE_URL ? new (require('pg').Pool)({ connectionString: process.env.TEST_DATABASE_URL }) : null;
class Pool {
  query(sql, p) { if (typeof p === 'function') return p(null, { rows: [] }); return query(sql, p); }
  async connect() { return { query, release() {} }; }
}

/* ---- JWT (real HS256) and bcrypt (salted scrypt) doubles ---- */
const b64 = (x) => Buffer.from(x).toString('base64url');
const mac = (s, k) => crypto.createHmac('sha256', k).update(s).digest('base64url');
const jwt = {
  sign(payload, key) {
    const body = `${b64('{"alg":"HS256"}')}.${b64(JSON.stringify(payload))}`;
    return `${body}.${mac(body, key)}`;
  },
  verify(token, key) {
    const [h, p, s] = String(token).split('.');
    if (s !== mac(`${h}.${p}`, key)) throw Object.assign(new Error('bad'), { name: 'JsonWebTokenError' });
    return JSON.parse(Buffer.from(p, 'base64url'));
  },
};
const bcrypt = {
  async hash(pw) { const s = crypto.randomBytes(8).toString('hex'); return `${s}$${crypto.scryptSync(pw, s, 32).toString('hex')}`; },
  async compare(pw, h) { const [s, d] = h.split('$'); return crypto.scryptSync(pw, s, 32).toString('hex') === d; },
};

/* ---- AI providers ---- */
const ai = { gemini: null, azure: null };
class GoogleGenAI {
  constructor() { this.models = { generateContent: async () => ai.gemini() }; }
}

const doubles = {
  express, cors: pass, dotenv: { config() {} }, pg: { Pool: real ? function () { return real; } : Pool }, jsonwebtoken: jwt, bcryptjs: bcrypt,
  'google-auth-library': { OAuth2Client: class {} }, resend: { Resend: class { emails = { send: async () => ({ data: {} }) }; } },
  '@google/genai': { GoogleGenAI }, 'microsoft-cognitiveservices-speech-sdk': {},
};
const load = Module._load;
Module._load = function (name, parent, main) {
  if (doubles[name]) return doubles[name];
  if (name === './azureSpeech' && /demoRoutes/.test(parent?.filename || ''))
    return { analyzePronunciation: (buf) => ai.azure(buf) };
  return load.call(this, name, parent, main);
};

const quiet = () => {};
console.error = quiet; console.warn = quiet; console.log = quiet;
require(path.join(__dirname, '..', 'server.js'));

/* ---- call(method, url, options): runs the real middleware chain and handler ---- */
async function call(method, url, { body, user, cookie, headers = {}, query: q = {} } = {}) {
  if (user) {
    cookie = `speaken_token=${jwt.sign({ sub: String(user.id), role: user.role }, process.env.JWT_SECRET)}`;
    if (!real) db.rules.unshift([/FROM users WHERE id = \$1$/, [user]]);
  }
  for (const route of app.routes) {
    const names = [];
    const re = new RegExp(`^${route.url.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; })}$`);
    const hit = route.m === method && re.exec(url);
    if (!hit) continue;
    const req = { method, path: url, body, query: q, params: Object.fromEntries(names.map((n, i) => [n, hit[i + 1]])),
      headers: { ...headers, ...(cookie ? { cookie } : {}) } };
    return await new Promise((resolve, reject) => {
      const out = { status: 200, headers: {}, cookies: {} };
      const res = {
        status(c) { out.status = c; return res; },
        json(d) { out.body = d; resolve(out); return res; },
        send(d) { out.body = d; resolve(out); return res; },
        end() { resolve(out); return res; },
        redirect(u) { out.status = 302; out.location = u; resolve(out); },
        sendFile(name, { root }) { out.file = path.join(root, name); resolve(out); },
        setHeader(k, v) { out.headers[k.toLowerCase()] = v; },
        cookie(n, v, o) { out.cookies[n] = { value: v, ...o }; },
        clearCookie(n) { out.cookies[n] = null; },
      };
      const run = (i) => Promise.resolve(route.handlers[i](req, res, () => run(i + 1))).catch(reject);
      run(0);
    });
  }
  throw new Error(`No route ${method} ${url}`);
}

function reset(...rules) { db.rules = rules; db.log = []; }
const student = { id: 7, email: 'student@example.com', username: 'student', role: 'STUDENT' };

module.exports = { real, call, reset, db, ai, bcrypt, student };
