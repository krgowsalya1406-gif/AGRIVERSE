import { Router } from 'express';
import { z } from 'zod';
import { q, one } from '../db.js';
import { h, parse, str, opt, date, id, fail, auth } from '../util.js';

const r = Router();
r.use(auth('admin'));

r.get('/analytics', h(async (req, res) => {
  const [counts, roles, sales, byDistrict] = await Promise.all([
    one(`SELECT (SELECT COUNT(*)::int FROM users) AS users, (SELECT COUNT(*)::int FROM products WHERE status='active') AS products,
      (SELECT COUNT(*)::int FROM orders) AS orders, (SELECT COUNT(*)::int FROM listings WHERE active) AS services,
      (SELECT COUNT(*)::int FROM posts) AS posts, (SELECT COUNT(*)::int FROM bookings) AS bookings`),
    q('SELECT role, COUNT(*)::int AS n FROM users GROUP BY role ORDER BY role'),
    q('SELECT status, COUNT(*)::int AS n, COALESCE(SUM(total),0) AS total FROM orders GROUP BY status'),
    q(`SELECT COALESCE(district,'Not set') AS district, COUNT(*)::int AS n FROM users GROUP BY 1 ORDER BY n DESC LIMIT 10`),
  ]);
  res.json({ counts, roles, sales, byDistrict });
}));

const LISTS = {
  users: 'SELECT id,name,email,mobile,role,district,state,active,expert,created_at FROM users ORDER BY id DESC LIMIT 500',
  products: 'SELECT p.id,p.name,p.price,p.quantity,p.unit,p.district,p.status,u.name AS farmer FROM products p JOIN users u ON u.id=p.farmer_id ORDER BY p.id DESC LIMIT 500',
  orders: 'SELECT o.id,o.item_name,o.total,o.status,f.name AS farmer,b.name AS buyer,o.created_at FROM orders o JOIN users f ON f.id=o.farmer_id JOIN users b ON b.id=o.buyer_id ORDER BY o.id DESC LIMIT 500',
  listings: 'SELECT l.id,l.category,l.title,l.district,l.active,u.name AS owner FROM listings l JOIN users u ON u.id=l.owner_id ORDER BY l.id DESC LIMIT 500',
  posts: 'SELECT p.id,p.type,p.title,u.name AS author,p.created_at FROM posts p JOIN users u ON u.id=p.user_id ORDER BY p.id DESC LIMIT 500',
  messages: 'SELECT id,name,email,message,created_at FROM contact_messages ORDER BY id DESC LIMIT 500',
};
const list = (name) => (Object.hasOwn(LISTS, name) ? q(LISTS[name]) : fail(404, 'Unknown list'));

r.get('/list/:name', h(async (req, res) => res.json(await list(req.params.name))));
r.get('/report/:name', h(async (req, res) => {
  const rows = await list(req.params.name);
  const cell = (v) => {
    let s = v instanceof Date ? v.toISOString() : String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
    return `"${s.replaceAll('"', '""')}"`;
  };
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  res.attachment(`${req.params.name}.csv`).send([cols.join(','), ...rows.map((x) => cols.map((c) => cell(x[c])).join(','))].join('\n'));
}));

r.patch('/users/:id', h(async (req, res) => {
  const d = parse(z.object({ active: z.boolean().optional(), expert: z.boolean().optional(), role: z.enum(['farmer', 'buyer', 'provider', 'admin']).optional() }), req.body);
  const uid = id(req.params.id);
  if (uid === req.user.id && (d.active === false || (d.role && d.role !== 'admin'))) fail(400, 'You cannot disable or demote yourself');
  const u = await one('UPDATE users SET active=COALESCE($1,active), expert=COALESCE($2,expert), role=COALESCE($3,role) WHERE id=$4 RETURNING id',
    [d.active ?? null, d.expert ?? null, d.role ?? null, uid]);
  if (!u) fail(404, 'Not found');
  if (d.active === false) await q(`DELETE FROM session WHERE (sess->>'userId')::int=$1`, [uid]);
  res.json({ ok: true });
}));
r.patch('/products/:id', h(async (req, res) => {
  const d = parse(z.object({ status: z.enum(['active', 'hidden']) }), req.body);
  if (!(await one(`UPDATE products SET status=$1 WHERE id=$2 AND status<>'removed' RETURNING id`, [d.status, id(req.params.id)]))) fail(404, 'Not found');
  res.json({ ok: true });
}));
r.patch('/listings/:id', h(async (req, res) => {
  const d = parse(z.object({ active: z.boolean() }), req.body);
  if (!(await one('UPDATE listings SET active=$1 WHERE id=$2 RETURNING id', [d.active, id(req.params.id)]))) fail(404, 'Not found');
  res.json({ ok: true });
}));

const scheme = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/), name: str(150), category: z.enum(['scheme', 'subsidy', 'loan', 'insurance', 'registration', 'office']),
  summary: str(1500), eligibility: opt(1000), documents: opt(1000), url: z.string().url().startsWith('https://'), verified_on: date,
});
r.post('/schemes', h(async (req, res) => {
  const d = parse(scheme, req.body);
  await q(`INSERT INTO schemes(slug,name,category,summary,eligibility,documents,url,verified_on) VALUES($1,$2,$3,$4,$5,$6,$7,$8)
    ON CONFLICT (slug) DO UPDATE SET name=$2,category=$3,summary=$4,eligibility=$5,documents=$6,url=$7,verified_on=$8`,
    [d.slug, d.name, d.category, d.summary, d.eligibility, d.documents, d.url, d.verified_on]);
  res.json({ ok: true });
}));
r.delete('/schemes/:id', h(async (req, res) => {
  if (!(await one('DELETE FROM schemes WHERE id=$1 RETURNING id', [id(req.params.id)]))) fail(404, 'Not found');
  res.json({ ok: true });
}));

export default r;
