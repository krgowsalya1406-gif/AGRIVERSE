import express from 'express';
import session from 'express-session';
import connectPg from 'connect-pg-simple';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { pool, one, initDb } from './db.js';
import auth from './routes/auth.js';
import farm from './routes/farm.js';
import market from './routes/market.js';
import community from './routes/community.js';
import admin from './routes/admin.js';
import integrations from './routes/integrations.js';

export async function createApp() {
  await initDb();
  const prod = process.env.NODE_ENV === 'production';
  if (prod && !process.env.SESSION_SECRET) throw new Error('SESSION_SECRET is required in production');

  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://commons.wikimedia.org', 'https://upload.wikimedia.org', 'https://thumb.wikimedia.org'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: ["'self'"],
        upgradeInsecureRequests: prod ? [] : null,
      },
    },
  }));
  app.use(express.json({ limit: '100kb' }));

  const PgStore = connectPg(session);
  app.use('/api', session({
    name: 'agv',
    store: new PgStore({ pool, createTableIfMissing: true }),
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: prod },
  }));

  app.use('/api', async (req, res, next) => {
    try {
      // CSRF: browsers cannot add this header cross-site without a CORS preflight, which we never allow.
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('x-agriverse') !== '1') return res.status(403).json({ error: 'Missing request header' });
      if (req.session.userId) req.user = await one('SELECT * FROM users WHERE id=$1 AND active', [req.session.userId]);
      next();
    } catch (e) { next(e); }
  });

  app.get('/api/health', async (req, res) => {
    try { await pool.query('SELECT 1'); res.json({ ok: true }); }
    catch { res.status(503).json({ ok: false }); }
  });
  app.use('/api/auth', auth);
  app.use('/api/admin', admin);
  app.use('/api', integrations, farm, market, community);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  const dist = path.resolve(import.meta.dirname, '../../client/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { setHeaders: (res, file) => { if (file.includes(`${path.sep}assets${path.sep}`)) res.set('Cache-Control', 'public, max-age=31536000, immutable'); } }));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((err, req, res, next) => {
    const status = err.name === 'MulterError' || err.type === 'entity.parse.failed' ? 400 : err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong on the server' : err.message });
  });
  return app;
}
