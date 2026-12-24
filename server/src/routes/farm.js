import { Router } from 'express';
import { z } from 'zod';
import { q, one } from '../db.js';
import { h, parse, str, opt, optNum, num, date, optDate, id, fail, auth } from '../util.js';

const r = Router();

const cropSchema = z.object({
  name: str(60), variety: opt(60), area_acres: optNum, sown_date: optDate, expected_harvest: optDate,
  stage: z.enum(['planned', 'sown', 'vegetative', 'flowering', 'maturity', 'harvested']).default('sown'),
  health: z.enum(['healthy', 'watch', 'affected']).default('healthy'),
});
const cropVals = (d) => [d.name, d.variety, d.area_acres, d.sown_date, d.expected_harvest, d.stage, d.health];

const ownCrop = async (cropId, userId) => {
  if (!cropId) return null;
  if (!(await one('SELECT 1 FROM crops WHERE id=$1 AND user_id=$2', [cropId, userId]))) fail(400, 'Unknown crop');
  return cropId;
};

r.use(['/crops', '/records', '/expenses', '/summary', '/dashboard'], auth());

r.get('/crops', h(async (req, res) => res.json(await q('SELECT * FROM crops WHERE user_id=$1 ORDER BY created_at DESC', [req.user.id]))));
r.post('/crops', h(async (req, res) => {
  const d = parse(cropSchema, req.body);
  res.status(201).json(await one(
    'INSERT INTO crops(user_id,name,variety,area_acres,sown_date,expected_harvest,stage,health) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
    [req.user.id, ...cropVals(d)]));
}));
r.put('/crops/:id', h(async (req, res) => {
  const d = parse(cropSchema, req.body);
  const row = await one(
    'UPDATE crops SET name=$1,variety=$2,area_acres=$3,sown_date=$4,expected_harvest=$5,stage=$6,health=$7 WHERE id=$8 AND user_id=$9 RETURNING *',
    [...cropVals(d), id(req.params.id), req.user.id]);
  if (!row) fail(404, 'Not found');
  res.json(row);
}));
r.delete('/crops/:id', h(async (req, res) => {
  if (!(await one('DELETE FROM crops WHERE id=$1 AND user_id=$2 RETURNING id', [id(req.params.id), req.user.id]))) fail(404, 'Not found');
  res.json({ ok: true });
}));

const recordSchema = z.object({
  module: z.string().regex(/^[a-z-]{3,40}$/), title: str(150), due_date: optDate, crop_id: optNum,
  data: z.record(z.string().max(40), z.union([z.string().max(2000), z.number(), z.boolean()]))
    .refine((o) => Object.keys(o).length <= 20, 'too many fields').default({}),
});
r.get('/records', h(async (req, res) => res.json(await q(
  'SELECT * FROM farm_records WHERE user_id=$1 AND module=$2 ORDER BY created_at DESC LIMIT 200',
  [req.user.id, String(req.query.module || '')]))));
r.post('/records', h(async (req, res) => {
  const d = parse(recordSchema, req.body);
  res.status(201).json(await one(
    'INSERT INTO farm_records(user_id,module,crop_id,title,due_date,data) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',
    [req.user.id, d.module, await ownCrop(d.crop_id, req.user.id), d.title, d.due_date, d.data]));
}));
r.patch('/records/:id', h(async (req, res) => {
  const d = parse(z.object({ done: z.boolean() }), req.body);
  const row = await one('UPDATE farm_records SET done=$1 WHERE id=$2 AND user_id=$3 RETURNING *', [d.done, id(req.params.id), req.user.id]);
  if (!row) fail(404, 'Not found');
  res.json(row);
}));
r.delete('/records/:id', h(async (req, res) => {
  if (!(await one('DELETE FROM farm_records WHERE id=$1 AND user_id=$2 RETURNING id', [id(req.params.id), req.user.id]))) fail(404, 'Not found');
  res.json({ ok: true });
}));

r.get('/expenses', h(async (req, res) => res.json(await q(
  `SELECT e.*, c.name AS crop_name FROM expenses e LEFT JOIN crops c ON c.id=e.crop_id
   WHERE e.user_id=$1 ORDER BY spent_on DESC, e.id DESC LIMIT 500`, [req.user.id]))));
r.post('/expenses', h(async (req, res) => {
  const d = parse(z.object({ kind: z.enum(['expense', 'income']).default('expense'), category: str(60), amount: num, spent_on: date, note: opt(300), crop_id: optNum }), req.body);
  res.status(201).json(await one(
    'INSERT INTO expenses(user_id,crop_id,kind,category,amount,spent_on,note) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [req.user.id, await ownCrop(d.crop_id, req.user.id), d.kind, d.category, d.amount, d.spent_on, d.note]));
}));
r.delete('/expenses/:id', h(async (req, res) => {
  if (!(await one('DELETE FROM expenses WHERE id=$1 AND user_id=$2 RETURNING id', [id(req.params.id), req.user.id]))) fail(404, 'Not found');
  res.json({ ok: true });
}));

export async function summary(userId) {
  const [t, sales] = await Promise.all([
    one(`SELECT COALESCE(SUM(amount) FILTER (WHERE kind='expense'),0) AS expenses,
                COALESCE(SUM(amount) FILTER (WHERE kind='income'),0) AS other_income FROM expenses WHERE user_id=$1`, [userId]),
    one(`SELECT COALESCE(SUM(o.total) FILTER (WHERE p.status='confirmed'),0) AS received,
                COALESCE(SUM(o.total) FILTER (WHERE o.status IN ('accepted','shipped','delivered') AND p.status IS DISTINCT FROM 'confirmed'),0) AS pending
         FROM orders o LEFT JOIN payments p ON p.order_id=o.id WHERE o.farmer_id=$1`, [userId]),
  ]);
  const income = t.other_income + sales.received;
  return { expenses: t.expenses, otherIncome: t.other_income, salesReceived: sales.received, salesPending: sales.pending, income, profit: income - t.expenses };
}
r.get('/summary', h(async (req, res) => {
  const byCategory = await q(`SELECT category, SUM(amount) AS total FROM expenses WHERE user_id=$1 AND kind='expense' GROUP BY category ORDER BY total DESC`, [req.user.id]);
  res.json({ ...(await summary(req.user.id)), byCategory });
}));

r.get('/dashboard', h(async (req, res) => {
  const u = req.user.id;
  const [farm, crops, tasks, orders, money, bookings] = await Promise.all([
    one('SELECT * FROM farmer_profiles WHERE user_id=$1', [u]),
    q(`SELECT * FROM crops WHERE user_id=$1 AND stage<>'harvested' ORDER BY expected_harvest NULLS LAST`, [u]),
    q('SELECT * FROM farm_records WHERE user_id=$1 AND due_date IS NOT NULL AND NOT done ORDER BY due_date LIMIT 20', [u]),
    q('SELECT id,item_name,quantity,unit,total,status,buyer_id,farmer_id FROM orders WHERE farmer_id=$1 OR buyer_id=$1 ORDER BY created_at DESC LIMIT 5', [u]),
    summary(u),
    q(`SELECT b.id,b.status,b.needed_on,l.title,(l.owner_id=$1) AS incoming FROM bookings b JOIN listings l ON l.id=b.listing_id
       WHERE b.user_id=$1 OR l.owner_id=$1 ORDER BY b.created_at DESC LIMIT 5`, [u]),
  ]);
  res.json({ farm: farm || null, crops, tasks, orders, money, bookings });
}));

export default r;
