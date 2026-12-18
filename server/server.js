require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
app.set('trust proxy', 1);

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not configured');
}

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const { toCsv } = require('./csv');

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const googleCallbackUrl =
  process.env.GOOGLE_CALLBACK_URL ||
  'https://speaken.onrender.com/api/auth/google/callback';

const googleOAuthClient =
  googleClientId && googleClientSecret
    ? new OAuth2Client(
        googleClientId,
        googleClientSecret,
        googleCallbackUrl
      )
    : null;

const frontendUrl =
  process.env.FRONTEND_URL || 'https://speakkenn.netlify.app';

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5174',
    'https://speakkenn.netlify.app',
    'https://speakken.netlify.app'
  ],
  credentials: true
}));

app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // A database on the same computer works without SSL.
  ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || '') ? false : { rejectUnauthorized: false },
});

const authCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const authCookieClearOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  path: '/',
};

const { Resend } = require('resend');

const resend = new Resend(process.env.RESEND_API_KEY);

async function sendEmail({ to, subject, html }) {
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    html,
  });

  if (error) {
    console.error('Resend error details:', error);
    throw error;
  }

  return data;
}

function getTokenFromCookie(req) {
  const cookies = req.headers.cookie || '';

  for (const part of cookies.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;

    const name = part.slice(0, separator).trim();
    if (name !== 'speaken_token') continue;

    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }

  return null;
}

function createAuthToken(user) {
  return jwt.sign(
    { sub: String(user.id), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function setAuthCookie(res, user) {
  res.cookie('speaken_token', createAuthToken(user), authCookieOptions);
}

function readCookie(req, name) {
  const cookies = req.headers.cookie || '';

  for (const part of cookies.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;

    if (part.slice(0, separator).trim() === name) {
      try {
        return decodeURIComponent(part.slice(separator + 1).trim());
      } catch {
        return null;
      }
    }
  }

  return null;
}

const oauthCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  path: '/',
  maxAge: 10 * 60 * 1000,
};

function sanitizeReturnTo(raw) {
  if (typeof raw !== 'string') return '/';
  try {
    const decoded = decodeURIComponent(raw);
    if (
      decoded.startsWith('/') &&
      !decoded.startsWith('//') &&
      !decoded.includes('\\')
    ) {
      return decoded;
    }
  } catch {
    // Ignore malformed URI encoding
  }
  return '/';
}

function createSignedOAuthState(returnTo) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const exp = Date.now() + 10 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({ nonce, exp, returnTo }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedOAuthState(stateToken) {
  if (typeof stateToken !== 'string') return null;
  const parts = stateToken.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return {
      returnTo: sanitizeReturnTo(parsed.returnTo),
    };
  } catch {
    return null;
  }
}

app.get('/api/auth/google', (req, res) => {
  if (!googleOAuthClient) {
    return res.status(503).json({
      error: 'Google login is not configured',
    });
  }

  const returnTo = sanitizeReturnTo(req.query.returnTo);
  const state = createSignedOAuthState(returnTo);

  res.cookie('speaken_oauth_state', state, oauthCookieOptions);
  res.cookie(
    'speaken_oauth_return',
    encodeURIComponent(returnTo),
    oauthCookieOptions
  );

  const url = googleOAuthClient.generateAuthUrl({
    scope: ['openid', 'email', 'profile'],
    state,
    prompt: 'select_account',
  });

  return res.redirect(url);
});

app.get('/api/auth/google/callback', async (req, res) => {
  const stateCookie = readCookie(req, 'speaken_oauth_state');
  const returnCookie = readCookie(req, 'speaken_oauth_return');
  const queryState = typeof req.query.state === 'string' ? req.query.state : '';
  const verifiedState = verifySignedOAuthState(queryState);
  const cookieMatchesQuery = Boolean(
    stateCookie && queryState && queryState === stateCookie
  );

  console.log('OAuth state debug:', {
    hasStateCookie: Boolean(stateCookie),
    hasQueryState: Boolean(queryState),
    stateMatches: cookieMatchesQuery || Boolean(verifiedState),
  });

  res.clearCookie('speaken_oauth_state', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
  });
  res.clearCookie('speaken_oauth_return', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
  });

  if (!googleOAuthClient) {
    return res.status(503).send('Google login is not configured');
  }

  if (!verifiedState && !cookieMatchesQuery) {
    return res.status(400).send('Invalid OAuth state. Please try again.');
  }

  if (req.query.error || typeof req.query.code !== 'string') {
    return res.redirect(`${frontendUrl}/login?error=google_login_failed`);
  }

  try {
    const { tokens } = await googleOAuthClient.getToken({
      code: req.query.code,
      redirect_uri: googleCallbackUrl,
    });

    if (!tokens.id_token) {
      throw new Error('Google did not return an ID token');
    }

    const ticket = await googleOAuthClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: googleClientId,
    });

    const profile = ticket.getPayload();

    if (
      !profile ||
      !profile.sub ||
      !profile.email ||
      profile.email_verified !== true
    ) {
      return res.status(401).send(
        'Google account email could not be verified.'
      );
    }

    const email = profile.email.trim().toLowerCase();

    let result = await pool.query(
      `SELECT id, email, username, role, created_at
       FROM users
       WHERE email = $1`,
      [email]
    );

    let user = result.rows[0];

    if (!user) {
      const baseUsername =
        (email.split('@')[0]
          .replace(/[^a-zA-Z0-9_]/g, '_')
          .slice(0, 40) || 'student');

      let username = baseUsername;
      let suffix = 1;

      while (true) {
        const usernameCheck = await pool.query(
          'SELECT id FROM users WHERE username = $1',
          [username]
        );

        if (usernameCheck.rows.length === 0) break;

        suffix += 1;
        username =
          `${baseUsername.slice(0, 50 - String(suffix).length - 1)}_${suffix}`;
      }

      const randomPassword = crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomPassword, 12);

      result = await pool.query(
        `INSERT INTO users (
          username,
          email,
          password_hash,
          role,
          email_verified,
          email_verified_at
        )
        VALUES ($1, $2, $3, 'STUDENT', TRUE, NOW())
        RETURNING id, email, username, role, created_at`,
        [username, email, passwordHash]
      );

      user = result.rows[0];
    }

    if (user) {
      await pool.query(
        `UPDATE users
         SET email_verified = TRUE,
             email_verified_at = COALESCE(email_verified_at, NOW())
         WHERE id = $1`,
        [user.id]
      );
    }

    setAuthCookie(res, user);

    const returnTo = verifiedState?.returnTo || sanitizeReturnTo(returnCookie);

    return res.redirect(`${frontendUrl}${returnTo}`);
  } catch (err) {
    console.error('GOOGLE AUTH ERROR:', err.message);
    return res.redirect(`${frontendUrl}/login?error=google_login_failed`);
  }
});

function publicUser(user) {
  return {
    id: String(user.id),
    email: user.email,
    username: user.username,
    display_name: user.username,
    full_name: '',
    bio: '',
    avatar_url: '',
    language: 'English',
    created_date: user.created_at,
    role: user.role,
  };
}

async function requireAuth(req, res, next) {
  const token = getTokenFromCookie(req);

  if (!token) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const result = await pool.query(
      `SELECT id, email, username, role, created_at
       FROM users WHERE id = $1`,
      [payload.sub]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' ||
        err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    console.error('AUTH ERROR:', err.message);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}

app.post('/api/auth/register', async (req, res) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = req.body.password;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please provide a valid email' });
    }

    if (email.length > 100) {
      return res.status(400).json({ error: 'Email is too long' });
    }

    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters',
      });
    }

    if (Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({
        error: 'Password is too long',
      });
    }

    const emailCheck = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (emailCheck.rows.length > 0) {
      return res.status(409).json({
        error: 'An account with this email already exists',
      });
    }

    const baseUsername =
      email.split('@')[0]
        .replace(/[^a-zA-Z0-9_]/g, '_')
        .slice(0, 40) || 'student';

    let username = baseUsername;
    let suffix = 1;

    while (true) {
      const check = await client.query(
        'SELECT id FROM users WHERE username = $1',
        [username]
      );

      if (check.rows.length === 0) break;

      suffix += 1;
      username = `${baseUsername.slice(0, 50 - String(suffix).length - 1)}_${suffix}`;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await client.query('BEGIN');
    transactionStarted = true;

    const result = await client.query(
      `INSERT INTO users (
        username,
        email,
        password_hash,
        role,
        email_verified,
        email_verified_at
      )
      VALUES ($1, $2, $3, 'STUDENT', TRUE, NOW())
      RETURNING id, email, username, role, created_at`,
      [username, email, passwordHash]
    );

    await client.query('COMMIT');
    transactionStarted = false;

    const createdUser = result.rows[0];
    setAuthCookie(res, createdUser);

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      user: publicUser(createdUser),
    });
  } catch (err) {
    if (transactionStarted) {
      await client.query('ROLLBACK').catch(() => {});
    }

    if (err.code === '23505') {
      return res.status(409).json({
        error: 'Email or username is already registered',
      });
    }

    console.error('REGISTER ERROR:', err.message);

    return res.status(500).json({
      error: 'Internal Server Error',
    });
  } finally {
    client.release();
  }
});

app.get('/api/auth/verify-email', async (req, res) => {
  const client = await pool.connect();

  try {
    const token = String(req.query.token || '');

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(400).send('Invalid verification link.');
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    await client.query('BEGIN');

    const tokenResult = await client.query(
      `SELECT id, user_id
       FROM email_verification_tokens
       WHERE token_hash = $1
         AND expires_at > NOW()
       FOR UPDATE`,
      [tokenHash]
    );

    if (tokenResult.rows.length === 0) {
      await client.query('ROLLBACK');

      return res.status(400).send(
        'Verification link is invalid or expired.'
      );
    }

    const verification = tokenResult.rows[0];

    await client.query(
      `UPDATE users
       SET email_verified = TRUE,
           email_verified_at = NOW()
       WHERE id = $1`,
      [verification.user_id]
    );

    await client.query(
      `DELETE FROM email_verification_tokens
       WHERE id = $1`,
      [verification.id]
    );

    await client.query('COMMIT');

    return res.send(`
      <html>
        <body style="font-family:Arial;text-align:center;padding:50px;">
          <h1>Email verified successfully!</h1>
          <p>Your SpeaKen account is now verified.</p>
          <a href="${frontendUrl}/login">Go to Login</a>
        </body>
      </html>
    `);

  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});

    console.error('EMAIL VERIFICATION ERROR:', err.message);

    return res.status(500).send('Internal Server Error');

  } finally {
    client.release();
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
    return res.status(400).json({
      error: 'Please provide a valid email',
    });
  }

  let tokenHash;

  try {
    const result = await pool.query(
      'SELECT id, email FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.json({
        success: true,
        message: 'If an account exists, a reset link will be sent.',
      });
    }

    const user = result.rows[0];

    const resetToken = crypto.randomBytes(32).toString('hex');

    tokenHash = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await pool.query(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = $1 AND used_at IS NULL`,
      [user.id]
    );

    await pool.query(
      `INSERT INTO password_reset_tokens
       (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, tokenHash, expiresAt]
    );

    const resetLink =
      `${frontendUrl}/reset-password?token=${resetToken}`;

    try {
      await sendEmail({
        to: user.email,
        subject: 'Reset your SpeaKen password',
        html: `
          <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;">
            <h2>Reset your SpeaKen password</h2>
            <p>We received a request to reset your password.</p>
            <p>
              <a href="${resetLink}"
                 style="display:inline-block;padding:12px 22px;background:#7A5C40;color:white;text-decoration:none;border-radius:6px;">
                Reset password
              </a>
            </p>
            <p>This link expires in 30 minutes.</p>
            <p>If you did not request this, ignore this email.</p>
          </div>
        `,
      });
    } catch (emailError) {
      console.error('PASSWORD RESET EMAIL ERROR:', emailError);

      await pool.query(
        `UPDATE password_reset_tokens
         SET used_at = NOW()
         WHERE token_hash = $1`,
        [tokenHash]
      );
    }

    return res.json({
      success: true,
      message: 'If an account exists, a reset link will be sent.',
    });

  } catch (err) {
    console.error('FORGOT PASSWORD ERROR:', err);

    return res.status(500).json({
      error: 'Internal Server Error',
    });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const token = String(req.body.token || '');
  const password = req.body.password;

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return res.status(400).json({
      error: 'Invalid or expired reset link',
    });
  }

  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({
      error: 'Password must be at least 8 characters',
    });
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({
      error: 'Password is too long',
    });
  }

  const client = await pool.connect();

  try {
    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    await client.query('BEGIN');

    const tokenResult = await client.query(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = $1
         AND expires_at > NOW()
         AND used_at IS NULL
       FOR UPDATE`,
      [tokenHash]
    );

    if (tokenResult.rows.length === 0) {
      await client.query('ROLLBACK');

      return res.status(400).json({
        error: 'Reset link is invalid or expired',
      });
    }

    const resetRecord = tokenResult.rows[0];

    const passwordHash = await bcrypt.hash(password, 12);

    await client.query(
      `UPDATE users
       SET password_hash = $1
       WHERE id = $2`,
      [passwordHash, resetRecord.user_id]
    );

    await client.query(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = $1 AND used_at IS NULL`,
      [resetRecord.user_id]
    );

    await client.query('COMMIT');

    return res.json({
      success: true,
      message: 'Password has been reset successfully',
    });

  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});

    console.error('RESET PASSWORD ERROR:', err);

    return res.status(500).json({
      error: 'Internal Server Error',
    });

  } finally {
    client.release();
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = req.body.password;

    if (typeof password !== 'string' || !email) {
      return res.status(400).json({
        error: 'Email and password are required',
      });
    }

    const result = await pool.query(
      `SELECT id, email, username, password_hash,
              role, created_at, email_verified
       FROM users
       WHERE email = $1`,
      [email]
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        error: 'Invalid email or password',
      });
    }

    setAuthCookie(res, user);

    return res.json({
      user: publicUser(user),
    });

  } catch (err) {
    console.error('LOGIN ERROR:', err.message);

    return res.status(500).json({
      error: 'Internal Server Error',
    });
  }
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  // display_name is the name the user typed in Profile (empty until they set it).
  let displayName = '';
  try {
    const { rows } = await pool.query('SELECT display_name FROM users WHERE id = $1', [req.user.id]);
    displayName = rows[0]?.display_name || '';
  } catch (err) {
    // column may not exist yet on a fresh database
  }
  return res.json({ ...publicUser(req.user), display_name: displayName });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('speaken_token', authCookieClearOptions);
  return res.status(204).end();
});

pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('❌ ОШИБКА БАЗЫ ДАННЫХ:', err.message);
  } else {
    console.log('✅ БАЗА ДАННЫХ ПОДКЛЮЧЕНА УСПЕШНО!');
  }
});

app.get('/api/v1/topics', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, title, category, description FROM topics'
    );

    res.json(result.rows);
  } catch (err) {
    console.error('ОШИБКА В /topics:', err.message);
    res.status(500).json({
      error: 'Internal Server Error'
    });
  }
});

app.get('/api/v1/topics/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      'SELECT id, title, category, description FROM topics WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Topic not found'
      });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('ОШИБКА В /topics/:id:', err.message);
    res.status(500).json({
      error: 'Internal Server Error'
    });
  }
});

app.use(require('./demoRoutes')({ pool, requireAuth }));
app.use(require('./vocabulary')({ pool, requireAuth }));

// The student's own results as a CSV file.
app.get('/api/v1/reports/export-csv', requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT session_date, topic, evaluation_scale, overall_score, overall_band, fluency_score,
              vocabulary_score, grammar_score, pronunciation_score, words_per_minute
       FROM practice_sessions
       WHERE user_id = $1 AND status = 'completed'
       ORDER BY session_date DESC`,
      [req.user.id]
    );

    const csv = toCsv(
      ['Date', 'Topic', 'Scale', 'Overall', 'Fluency', 'Vocabulary', 'Grammar', 'Pronunciation', 'Words per minute'],
      rows.map((r) => [
        r.session_date, r.topic, r.evaluation_scale, r.evaluation_scale === 'ielts' ? r.overall_band : r.overall_score,
        r.fluency_score, r.vocabulary_score, r.grammar_score, r.pronunciation_score, r.words_per_minute,
      ])
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="speaken-report.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    console.error('EXPORT CSV ERROR:', err.message);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

const PORT = process.env.PORT || 3000;
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    message: 'English Learning App API is running',
    version: '1.0.0'
  });
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
