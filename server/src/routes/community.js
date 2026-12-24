// Service listings, bookings, community forum, notifications, schemes, contact form.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { q, one, notify } from '../db.js';
import { h, parse, str, opt, optNum, date, id, fail, auth } from '../util.js';

const r = Router();
const CATS = ['machinery', 'labour_job', 'labour_worker', 'drone', 'storage', 'packaging', 'transport', 'veterinary', 'seed_supplier'];
// Anyone may post farm jobs or offer labour; business services need a farmer (owner-rented equipment) or provider account.
const canList = (role, cat) => cat.startsWith('labour') || role === 'provider' || role === 'admin' || (role === 'farmer' && cat === 'machinery');

const listingSchema = z.object({
  category: z.enum(CATS), title: str(120), description: opt(800), price: optNum, price_unit: opt(30),
  district: str(60), phone: z.string().trim().regex(/^\+?[\d\s-]{7,15}$/, 'enter a valid phone number'),
});

r.get('/listings', h(async (req, res) => {
  const cat = parse(z.enum(CATS), req.query.category);
  const district = String(req.query.district || '').slice(0, 60);
  const rows = await q(
    `SELECT l.*, u.name AS owner_name FROM listings l JOIN users u ON u.id=l.owner_id
     WHERE l.category=$1 AND l.active AND u.active AND l.district ILIKE $2 ORDER BY l.created_at DESC LIMIT 100`,
    [cat, `%${district}%`]);
  res.json(req.user ? rows : rows.map(({ phone, ...x }) => x));
}));
r.post('/listings', auth(), h(async (req, res) => {
  const d = parse(listingSchema, req.body);
  if (!canList(req.user.role, d.category)) fail(403, 'Sign up as a service provider to post this kind of listing');
  res.status(201).json(await one(
    `INSERT INTO listings(owner_id,category,title,description,price,price_unit,district,phone) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.user.id, d.category, d.title, d.description, d.price, d.price_unit, d.district, d.phone]));
}));
r.delete('/listings/:id', auth(), h(async (req, res) => {
  if (!(await one('UPDATE listings SET active=false WHERE id=$1 AND owner_id=$2 RETURNING id', [id(req.params.id), req.user.id]))) fail(404, 'Not found');
  res.json({ ok: true });
}));

r.post('/listings/:id/bookings', auth(), h(async (req, res) => {
  const d = parse(z.object({ needed_on: date, note: opt(500) }), req.body);
  const l = await one('SELECT * FROM listings WHERE id=$1 AND active', [id(req.params.id)]);
  if (!l) fail(404, 'Listing not found');
  if (l.owner_id === req.user.id) fail(400, 'This is your own listing');
  if (await one(`SELECT 1 FROM bookings WHERE listing_id=$1 AND needed_on=$2 AND status='accepted'`, [l.id, d.needed_on]) && !l.category.startsWith('labour'))
    fail(409, 'Already booked on that date');
  await q('INSERT INTO bookings(listing_id,user_id,needed_on,note) VALUES($1,$2,$3,$4)', [l.id, req.user.id, d.needed_on, d.note]);
  await notify(q, l.owner_id, `New request for "${l.title}" on ${d.needed_on}`, '/bookings');
  res.status(201).json({ ok: true });
}));
r.get('/bookings', auth(), h(async (req, res) => res.json(await q(
  `SELECT b.*, l.title, l.category, l.owner_id, o.name AS owner_name, l.phone AS owner_phone, u.name AS requester_name, u.mobile AS requester_phone
   FROM bookings b JOIN listings l ON l.id=b.listing_id JOIN users o ON o.id=l.owner_id JOIN users u ON u.id=b.user_id
   WHERE b.user_id=$1 OR l.owner_id=$1 ORDER BY b.created_at DESC LIMIT 200`, [req.user.id]))));
r.patch('/bookings/:id', auth(), h(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['accepted', 'rejected', 'completed', 'cancelled']) }), req.body);
  const b = await one('SELECT b.*, l.owner_id, l.title FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE b.id=$1', [id(req.params.id)]);
  const isOwner = b?.owner_id === req.user.id;
  if (!b || (!isOwner && b.user_id !== req.user.id)) fail(404, 'Not found');
  const allowed = isOwner
    ? { requested: ['accepted', 'rejected'], accepted: ['completed'] }
    : { requested: ['cancelled'], accepted: ['cancelled'] };
  if (!allowed[b.status]?.includes(status)) fail(409, `Cannot change a ${b.status} booking to ${status}`);
  await q('UPDATE bookings SET status=$1 WHERE id=$2', [status, b.id]);
  await notify(q, isOwner ? b.user_id : b.owner_id, `Booking "${b.title}" is now ${status}`, '/bookings');
  res.json({ ok: true });
}));

// ---- Community ----
const TYPES = ['discussion', 'question', 'expert', 'announcement', 'story', 'resource'];
r.get('/posts', h(async (req, res) => {
  const type = TYPES.includes(req.query.type) ? req.query.type : null;
  res.json(await q(
    `SELECT p.*, u.name AS author, u.district, u.expert, (SELECT COUNT(*)::int FROM replies WHERE post_id=p.id) AS reply_count
     FROM posts p JOIN users u ON u.id=p.user_id WHERE u.active AND ($1::text IS NULL OR p.type=$1) ORDER BY p.created_at DESC LIMIT 100`, [type]));
}));
r.post('/posts', auth(), h(async (req, res) => {
  const d = parse(z.object({ type: z.enum(TYPES), title: str(150), body: str(4000) }), req.body);
  if (d.type === 'announcement' && req.user.role !== 'admin') fail(403, 'Only administrators can post announcements');
  res.status(201).json(await one('INSERT INTO posts(user_id,type,title,body) VALUES($1,$2,$3,$4) RETURNING *', [req.user.id, d.type, d.title, d.body]));
}));
r.get('/posts/:id/replies', h(async (req, res) => res.json(await q(
  `SELECT r.*, u.name AS author, u.expert FROM replies r JOIN users u ON u.id=r.user_id WHERE post_id=$1 AND u.active ORDER BY r.created_at`, [id(req.params.id)]))));
r.post('/posts/:id/replies', auth(), h(async (req, res) => {
  const d = parse(z.object({ body: str(2000) }), req.body);
  const p = await one('SELECT * FROM posts WHERE id=$1', [id(req.params.id)]);
  if (!p) fail(404, 'Post not found');
  await q('INSERT INTO replies(post_id,user_id,body) VALUES($1,$2,$3)', [p.id, req.user.id, d.body]);
  if (p.user_id !== req.user.id) await notify(q, p.user_id, `${req.user.name} replied to "${p.title}"`, '/community');
  res.status(201).json({ ok: true });
}));
r.delete('/posts/:id', auth(), h(async (req, res) => {
  const row = await one('DELETE FROM posts WHERE id=$1 AND (user_id=$2 OR $3) RETURNING id', [id(req.params.id), req.user.id, req.user.role === 'admin']);
  if (!row) fail(404, 'Not found');
  res.json({ ok: true });
}));
r.get('/neighbours', auth('farmer'), h(async (req, res) => res.json(await q(
  `SELECT u.name, u.village, u.district, u.mobile FROM users u JOIN farmer_profiles f ON f.user_id=u.id
   WHERE f.listed_locally AND u.active AND u.id<>$1 AND lower(u.district)=lower($2) LIMIT 100`,
  [req.user.id, req.user.district || '']))));

// ---- Notifications ----
r.get('/notifications', auth(), h(async (req, res) => res.json(await q('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC, id DESC LIMIT 50', [req.user.id]))));
r.post('/notifications/read', auth(), h(async (req, res) => { await q('UPDATE notifications SET read=true WHERE user_id=$1', [req.user.id]); res.json({ ok: true }); }));

r.get('/schemes', h(async (req, res) => res.json(await q('SELECT * FROM schemes ORDER BY id'))));
r.get('/stats', h(async (req, res) => res.json(await one(
  `SELECT (SELECT COUNT(*)::int FROM users WHERE role='farmer' AND active) AS farmers,
          (SELECT COUNT(*)::int FROM products WHERE status='active') AS products,
          (SELECT COUNT(*)::int FROM listings WHERE active) AS services,
          (SELECT COUNT(*)::int FROM orders) AS orders`))));
r.post('/contact', rateLimit({ windowMs: 3600_000, limit: 10 }), h(async (req, res) => {
  const d = parse(z.object({ name: str(80), email: z.string().email().max(200), message: str(2000) }), req.body);
  await q('INSERT INTO contact_messages(name,email,message) VALUES($1,$2,$3)', [d.name, d.email, d.message]);
  res.status(201).json({ ok: true });
}));

export default r;
