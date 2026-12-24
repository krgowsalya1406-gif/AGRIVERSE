import pg from 'pg';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { SCHEMES } from './schemes.js';

// NUMERIC and DATE come back as number / 'YYYY-MM-DD' strings, avoiding time-zone shifts.
pg.types.setTypeParser(1700, Number);
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://agriverse:agriverse@localhost:5432/agriverse',
});

export const q = async (text, params) => (await pool.query(text, params)).rows;
export const one = async (text, params) => (await q(text, params))[0];

export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(async (t, p) => (await client.query(t, p)).rows);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

export const notify = (run, userId, message, link) =>
  run('INSERT INTO notifications(user_id,message,link) VALUES($1,$2,$3)', [userId, message, link]);

export async function initDb() {
  await pool.query(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  for (const s of SCHEMES) {
    // Seed only: admin edits are never overwritten.
    await q(
      `INSERT INTO schemes(slug,name,category,summary,eligibility,documents,url,verified_on)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (slug) DO NOTHING`,
      [s.slug, s.name, s.category, s.summary, s.eligibility, s.documents, s.url, s.verified_on],
    );
  }
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    if (ADMIN_PASSWORD.length < 10) throw new Error('ADMIN_PASSWORD must be at least 10 characters');
    await q(
      `INSERT INTO users(name,email,password_hash,role) VALUES('Administrator',$1,$2,'admin')
       ON CONFLICT (email) DO NOTHING`,
      [ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(ADMIN_PASSWORD, 12)],
    );
  }
}
