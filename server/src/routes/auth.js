import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { q, one } from '../db.js';
import { h, parse, str, opt, optNum, fail, auth } from '../util.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60_000, limit: Number(process.env.AUTH_RATE_LIMIT || 30), standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again in 15 minutes.' } });

export const publicUser = (u) => u && ({ id: u.id, name: u.name, email: u.email, mobile: u.mobile, role: u.role, state: u.state, district: u.district, village: u.village, language: u.language, expert: u.expert });

const email = z.string().trim().toLowerCase().email().max(200);
const password = z.string().min(8, 'at least 8 characters').max(72);
const mobile = z.string().trim().regex(/^(\+91)?[6-9]\d{9}$/, 'enter a 10-digit Indian mobile number');
const profileFields = {
  name: str(80), mobile, state: str(60), district: str(60), village: opt(80),
  language: z.enum(['en', 'ta', 'hi']),
};
const role = z.enum(['farmer', 'buyer', 'provider']); // admins are created by the server operator only

const login = (req, userId, remember) => new Promise((resolve, reject) => {
  req.session.regenerate((err) => {
    if (err) return reject(err);
    req.session.userId = userId;
    if (remember) req.session.cookie.maxAge = 30 * 24 * 3600_000;
    else req.session.cookie.expires = false;
    req.session.save((e) => (e ? reject(e) : resolve()));
  });
});

r.post('/signup', limiter, h(async (req, res) => {
  const d = parse(z.object({ ...profileFields, email, password, confirmPassword: z.string(), role }), req.body);
  if (d.password !== d.confirmPassword) fail(400, 'Passwords do not match');
  const u = await one(
    `INSERT INTO users(name,email,mobile,password_hash,role,state,district,village,language)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (email) DO NOTHING RETURNING *`,
    [d.name, d.email, d.mobile, await bcrypt.hash(d.password, 12), d.role, d.state, d.district, d.village, d.language]);
  if (!u) fail(409, 'An account with this email already exists');
  await login(req, u.id, false);
  res.status(201).json({ user: publicUser(u) });
}));

r.post('/login', limiter, h(async (req, res) => {
  const d = parse(z.object({ email, password: z.string().max(72), remember: z.boolean().optional() }), req.body);
  const u = await one('SELECT * FROM users WHERE email=$1', [d.email]);
  if (!u?.password_hash || !(await bcrypt.compare(d.password, u.password_hash))) fail(401, 'Wrong email or password');
  if (!u.active) fail(403, 'This account has been disabled');
  await login(req, u.id, d.remember);
  res.json({ user: publicUser(u) });
}));

r.post('/logout', (req, res) => req.session.destroy(() => { res.clearCookie('agv'); res.json({ ok: true }); }));
r.get('/me', h(async (req, res) => res.json({ user: publicUser(req.user) || null })));

r.put('/me', auth(), h(async (req, res) => {
  const d = parse(z.object({ ...profileFields, role: role.optional() }), req.body);
  // A role can be chosen once, by a Google account that has not completed its profile yet.
  const newRole = d.role && !req.user.mobile && req.user.role !== 'admin' ? d.role : req.user.role;
  const u = await one(
    'UPDATE users SET name=$1,mobile=$2,state=$3,district=$4,village=$5,language=$6,role=$7 WHERE id=$8 RETURNING *',
    [d.name, d.mobile, d.state, d.district, d.village, d.language, newRole, req.user.id]);
  res.json({ user: publicUser(u) });
}));

r.get('/farm', auth(), h(async (req, res) => {
  res.json({ farm: (await one('SELECT * FROM farmer_profiles WHERE user_id=$1', [req.user.id])) || null });
}));
r.put('/farm', auth(), h(async (req, res) => {
  const d = parse(z.object({
    farm_name: opt(100), area_acres: optNum, soil_type: opt(60), water_source: opt(60),
    latitude: optNum, longitude: optNum,
    upi_id: opt(80).refine((v) => !v || /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(v), 'enter a UPI ID like name@bank'),
    listed_locally: z.boolean().default(false),
  }), req.body);
  const keys = ['farm_name', 'area_acres', 'soil_type', 'water_source', 'latitude', 'longitude', 'upi_id', 'listed_locally'];
  await q(
    `INSERT INTO farmer_profiles(user_id,${keys.join(',')}) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT (user_id) DO UPDATE SET ${keys.map((k) => `${k}=EXCLUDED.${k}`).join(',')}`,
    [req.user.id, ...keys.map((k) => d[k])]);
  res.json({ ok: true });
}));

// ---- Password reset (needs SMTP_URL) ----
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
r.post('/forgot', limiter, h(async (req, res) => {
  if (!process.env.SMTP_URL || !process.env.APP_URL) fail(503, 'Password reset email is not configured on this server. Please contact the administrator.');
  const d = parse(z.object({ email }), req.body);
  const u = await one('SELECT id FROM users WHERE email=$1 AND active', [d.email]);
  if (u) {
    const token = crypto.randomBytes(32).toString('hex');
    await q(`INSERT INTO password_resets VALUES($1,$2,now()+interval '1 hour')`, [sha(token), u.id]);
    // Not awaited, so response time does not reveal whether the account exists.
    nodemailer.createTransport(process.env.SMTP_URL).sendMail({
      from: process.env.MAIL_FROM || 'AGRIVERSE <no-reply@agriverse.local>', to: d.email,
      subject: 'Reset your AGRIVERSE password',
      text: `Reset your password (valid for 1 hour): ${process.env.APP_URL}/reset?token=${token}`,
    }).catch((e) => console.error('Reset mail failed:', e.message));
  }
  res.json({ message: 'If that email is registered, a reset link has been sent.' });
}));
r.post('/reset', limiter, h(async (req, res) => {
  const d = parse(z.object({ token: str(100), password }), req.body);
  const row = await one('DELETE FROM password_resets WHERE token_hash=$1 AND expires_at>now() RETURNING user_id', [sha(d.token)]);
  if (!row) fail(400, 'This reset link is invalid or has expired');
  await q('UPDATE users SET password_hash=$1 WHERE id=$2', [await bcrypt.hash(d.password, 12), row.user_id]);
  await q(`DELETE FROM session WHERE (sess->>'userId')::int=$1`, [row.user_id]);
  res.json({ message: 'Password updated. Please sign in.' });
}));

// ---- Google OAuth 2.0 (needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, APP_URL) ----
export const googleReady = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.APP_URL);
const redirectUri = () => `${process.env.APP_URL}/api/auth/google/callback`;

r.get('/google', limiter, (req, res) => {
  if (!googleReady()) return res.redirect('/signin?error=google_not_configured');
  req.session.oauthState = crypto.randomBytes(16).toString('hex');
  const params = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'code', scope: 'openid email profile',prompt: 'select_account', state: req.session.oauthState });
  req.session.save(() => res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`));
});

r.get('/google/callback', limiter, h(async (req, res) => {
  const { code, state } = req.query;
  if (!googleReady() || !code || !state || state !== req.session.oauthState) return res.redirect('/signin?error=google_failed');
  const token = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ code: String(code), client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri(), grant_type: 'authorization_code' }),
  }).then((x) => x.json());
  if (!token.access_token) return res.redirect('/signin?error=google_failed');
  const g = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${token.access_token}` } }).then((x) => x.json());
  if (!g.sub || !g.email_verified) return res.redirect('/signin?error=google_failed');
  const mail = g.email.toLowerCase();
  let u = await one('SELECT * FROM users WHERE google_id=$1', [g.sub]);
  if (!u) {
    const existing = await one('SELECT * FROM users WHERE email=$1', [mail]);
    if (existing) {
      // Password sign-ups do not verify email, so someone else may have pre-registered this address.
      // Google has now proven ownership: drop the old password and any open sessions.
      u = await one('UPDATE users SET google_id=$1, password_hash=NULL WHERE id=$2 RETURNING *', [g.sub, existing.id]);
      await q(`DELETE FROM session WHERE (sess->>'userId')::int=$1`, [existing.id]);
    } else {
      u = await one(`INSERT INTO users(name,email,google_id,role) VALUES($1,$2,$3,'farmer') RETURNING *`, [g.name || mail, mail, g.sub]);
    }
  }
  if (!u.active) return res.redirect('/signin?error=disabled');
  await login(req, u.id, true);
  res.redirect(u.mobile || u.role === 'admin' ? '/dashboard' : '/profile?complete=1');
}));

export default r;
