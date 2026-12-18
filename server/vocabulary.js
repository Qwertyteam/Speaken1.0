// Vocabulary progress: the words a student marked as known.
// On start it adds the table and columns it needs if they are missing (safe to run many times).
const express = require('express');

function migrationSteps(userIdType) {
  return [
    ['user_known_words table', `CREATE TABLE IF NOT EXISTS user_known_words (
        user_id ${userIdType} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        word_id VARCHAR(40) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, word_id))`],
    // Older databases created word_id as a number; the app stores codes like 'en-a1-2'.
    ['user_known_words.word_id: drop foreign key', `DO $$
        DECLARE c text;
        BEGIN
          FOR c IN
            SELECT con.conname FROM pg_constraint con
              JOIN pg_attribute att ON att.attrelid = con.conrelid AND att.attnum = ANY (con.conkey)
             WHERE con.conrelid = 'user_known_words'::regclass AND con.contype = 'f' AND att.attname = 'word_id'
          LOOP
            EXECUTE format('ALTER TABLE user_known_words DROP CONSTRAINT %I', c);
          END LOOP;
        END $$`],
    ['user_known_words.word_id: text', `ALTER TABLE user_known_words ALTER COLUMN word_id TYPE VARCHAR(40) USING word_id::text`],
    ['users.display_name', `ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name VARCHAR(100)`],
    ['practice_sessions.words_per_minute', `ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS words_per_minute INTEGER`],
  ];
}

async function columnType(pool, table, column) {
  const { rows } = await pool.query(
    `SELECT data_type FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = $1 AND column_name = $2`,
    [table, column]
  );
  const t = rows[0]?.data_type;
  if (t === 'integer') return 'INTEGER';
  if (t === 'uuid') return 'UUID';
  if (t === 'text' || t === 'character varying') return 'TEXT';
  return 'BIGINT';
}

// Runs every step on its own, so one failure does not block the rest.
async function migrate(pool) {
  let userIdType = 'BIGINT';
  try {
    userIdType = await columnType(pool, 'users', 'id');
  } catch (err) {
    console.error('Vocabulary migration, column type:', err.message);
  }
  for (const [step, sql] of migrationSteps(userIdType)) {
    try {
      await pool.query(sql);
    } catch (err) {
      console.error(`Vocabulary migration, ${step}:`, err.message);
    }
  }
}

module.exports = function vocabularyRoutes({ pool, requireAuth }) {
  const router = express.Router();
  const ready = migrate(pool);

  const wrap = (fn) => async (req, res) => {
    try {
      await ready;
      await fn(req, res);
    } catch (err) {
      console.error(`${req.method} ${req.path}:`, err.message);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  };

  const wordId = (v) => (/^[a-z0-9-]{1,40}$/i.test(String(v || '')) ? String(v) : null);

  router.get('/api/vocabulary/known', requireAuth, wrap(async (req, res) => {
    const { rows } = await pool.query('SELECT word_id FROM user_known_words WHERE user_id = $1', [req.user.id]);
    res.json(rows.map((r) => r.word_id));
  }));

  router.put('/api/vocabulary/known/:wordId', requireAuth, wrap(async (req, res) => {
    const id = wordId(req.params.wordId);
    if (!id) return res.status(400).json({ error: 'Invalid word' });
    await pool.query(
      'INSERT INTO user_known_words (user_id, word_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.user.id, id]
    );
    res.status(204).end();
  }));

  router.delete('/api/vocabulary/known/:wordId', requireAuth, wrap(async (req, res) => {
    const id = wordId(req.params.wordId);
    if (!id) return res.status(400).json({ error: 'Invalid word' });
    await pool.query('DELETE FROM user_known_words WHERE user_id = $1 AND word_id = $2', [req.user.id, id]);
    res.status(204).end();
  }));

  return router;
};
