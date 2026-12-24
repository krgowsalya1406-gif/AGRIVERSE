import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { q, one, tx, notify } from '../db.js';
import { h, parse, str, opt, num, id, fail, auth } from '../util.js';

const r = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

// Trust the file's magic bytes, not the client's declared type.
export const sniff = (b) =>
  b?.[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg'
    : b?.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'image/png'
      : b?.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : null;

r.get('/images/:id', h(async (req, res) => {
  const img = await one('SELECT mime,bytes FROM uploads WHERE id=$1', [id(req.params.id)]);
  if (!img) fail(404, 'Not found');
  res.set({ 'Content-Type': img.mime, 'Cache-Control': 'public, max-age=31536000, immutable' }).send(img.bytes);
}));

const productSchema = z.object({
  name: str(100), category: z.enum(['grains', 'vegetables', 'fruits', 'pulses', 'spices', 'dairy', 'other']),
  description: opt(1000), unit: z.enum(['kg', 'quintal', 'tonne', 'litre', 'dozen', 'piece']),
  quantity: z.coerce.number().min(0).max(1e9), price: num, quality: opt(60), district: str(60), state: opt(60),
});
const vals = (d) => [d.name, d.category, d.description, d.unit, d.quantity, d.price, d.quality, d.district, d.state];

async function saveImage(req) {
  if (!req.file) return null;
  const mime = sniff(req.file.buffer);
  if (!mime) fail(400, 'Photo must be a JPEG, PNG or WebP image');
  return (await one('INSERT INTO uploads(user_id,mime,bytes) VALUES($1,$2,$3) RETURNING id', [req.user.id, mime, req.file.buffer])).id;
}

const productSelect = `SELECT p.*, u.name AS farmer_name, u.village,
  (SELECT ROUND(AVG(rating),1) FROM reviews WHERE product_id=p.id) AS rating,
  (SELECT COUNT(*)::int FROM reviews WHERE product_id=p.id) AS review_count
  FROM products p JOIN users u ON u.id=p.farmer_id`;

r.get('/products', h(async (req, res) => {
  const where = [`p.status='active'`, 'u.active'];
  const params = [];
  const add = (sql, v) => { params.push(v); where.push(sql.replaceAll('?', `$${params.length}`)); };
  const { search, district, category, sort } = req.query;
  if (search) add('p.name ILIKE ?', `%${String(search).slice(0, 60)}%`);
  if (district) add('p.district ILIKE ?', `%${String(district).slice(0, 60)}%`);
  if (category) add('p.category = ?', String(category));
  const order = sort === 'price_asc' ? 'p.price ASC' : sort === 'price_desc' ? 'p.price DESC' : 'p.created_at DESC';
  res.json(await q(`${productSelect} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 100`, params));
}));
r.get('/products/mine', auth('farmer'), h(async (req, res) =>
  res.json(await q(`${productSelect} WHERE p.farmer_id=$1 AND p.status<>'removed' ORDER BY p.created_at DESC`, [req.user.id]))));
r.get('/products/:id', h(async (req, res) => {
  const p = await one(`${productSelect} WHERE p.id=$1 AND p.status='active' AND u.active`, [id(req.params.id)]);
  if (!p) fail(404, 'Product not found');
  const reviews = await q('SELECT v.rating,v.comment,v.created_at,u.name FROM reviews v JOIN users u ON u.id=v.buyer_id WHERE product_id=$1 ORDER BY v.created_at DESC', [p.id]);
  // Phone numbers only for signed-in users.
  const contact = req.user ? await one('SELECT mobile FROM users WHERE id=$1', [p.farmer_id]) : null;
  res.json({ ...p, reviews, farmer_mobile: contact?.mobile || null });
}));
r.post('/products', auth('farmer'), upload.single('image'), h(async (req, res) => {
  const d = parse(productSchema, req.body);
  res.status(201).json(await one(
    `INSERT INTO products(farmer_id,name,category,description,unit,quantity,price,quality,district,state,image_id)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [req.user.id, ...vals(d), await saveImage(req)]));
}));
r.put('/products/:id', auth('farmer'), upload.single('image'), h(async (req, res) => {
  const d = parse(productSchema, req.body);
  const pid = id(req.params.id);
  if (!(await one(`SELECT 1 FROM products WHERE id=$1 AND farmer_id=$2 AND status<>'removed'`, [pid, req.user.id]))) fail(404, 'Not found');
  res.json(await one(
    `UPDATE products SET name=$1,category=$2,description=$3,unit=$4,quantity=$5,price=$6,quality=$7,district=$8,state=$9,
     image_id=COALESCE($10,image_id) WHERE id=$11 RETURNING *`, [...vals(d), await saveImage(req), pid]));
}));
r.delete('/products/:id', auth('farmer'), h(async (req, res) => {
  // Soft delete keeps order history intact.
  if (!(await one(`UPDATE products SET status='removed' WHERE id=$1 AND farmer_id=$2 RETURNING id`, [id(req.params.id), req.user.id]))) fail(404, 'Not found');
  res.json({ ok: true });
}));

r.post('/products/:id/enquiries', auth('buyer'), h(async (req, res) => {
  const d = parse(z.object({ message: str(500) }), req.body);
  const p = await one(`SELECT id,farmer_id,name FROM products WHERE id=$1 AND status='active'`, [id(req.params.id)]);
  if (!p) fail(404, 'Product not found');
  await q('INSERT INTO enquiries(product_id,buyer_id,message) VALUES($1,$2,$3)', [p.id, req.user.id, d.message]);
  await notify(q, p.farmer_id, `New buyer enquiry about ${p.name}`, '/orders');
  res.status(201).json({ ok: true });
}));
r.get('/enquiries', auth(), h(async (req, res) => res.json(await q(
  `SELECT e.*, p.name AS product_name, p.farmer_id, u.name AS buyer_name, u.mobile AS buyer_mobile
   FROM enquiries e JOIN products p ON p.id=e.product_id JOIN users u ON u.id=e.buyer_id
   WHERE e.buyer_id=$1 OR p.farmer_id=$1 ORDER BY e.created_at DESC LIMIT 100`, [req.user.id]))));
r.patch('/enquiries/:id', auth('farmer'), h(async (req, res) => {
  const d = parse(z.object({ reply: str(500) }), req.body);
  const e = await one(
    `UPDATE enquiries e SET reply=$1 FROM products p WHERE e.id=$2 AND p.id=e.product_id AND p.farmer_id=$3 RETURNING e.buyer_id, p.name`,
    [d.reply, id(req.params.id), req.user.id]);
  if (!e) fail(404, 'Not found');
  await notify(q, e.buyer_id, `The farmer replied about ${e.name}`, '/orders');
  res.json({ ok: true });
}));

// ---- Orders ----
r.post('/orders', auth('buyer'), h(async (req, res) => {
  const d = parse(z.object({ product_id: num, quantity: num, address: str(300) }), req.body);
  const order = await tx(async (run) => {
    const [p] = await run(`SELECT p.* FROM products p JOIN users u ON u.id=p.farmer_id WHERE p.id=$1 AND p.status='active' AND u.active`, [d.product_id]);
    if (!p) fail(404, 'Product not available');
    if (d.quantity > p.quantity) fail(400, `Only ${p.quantity} ${p.unit} available`);
    const [o] = await run(
      `INSERT INTO orders(product_id,buyer_id,farmer_id,item_name,unit,quantity,unit_price,total,address)
       VALUES($1,$2,$3,$4,$5,$6,$7,ROUND($6::numeric*$7::numeric,2),$8) RETURNING *`,
      [p.id, req.user.id, p.farmer_id, p.name, p.unit, d.quantity, p.price, d.address]);
    await notify(run, p.farmer_id, `New order: ${d.quantity} ${p.unit} of ${p.name}`, '/orders');
    return o;
  });
  res.status(201).json(order);
}));

r.get('/orders', auth(), h(async (req, res) => res.json(await q(
  `SELECT o.*, f.name AS farmer_name, f.mobile AS farmer_mobile, b.name AS buyer_name, b.mobile AS buyer_mobile,
     pay.method AS pay_method, pay.reference AS pay_reference, pay.status AS pay_status,
     fp.upi_id AS farmer_upi, v.rating AS review_rating
   FROM orders o JOIN users f ON f.id=o.farmer_id JOIN users b ON b.id=o.buyer_id
   LEFT JOIN payments pay ON pay.order_id=o.id LEFT JOIN farmer_profiles fp ON fp.user_id=o.farmer_id
   LEFT JOIN reviews v ON v.order_id=o.id
   WHERE o.farmer_id=$1 OR o.buyer_id=$1 ORDER BY o.created_at DESC LIMIT 200`, [req.user.id]))));

const transitions = {
  accepted: { from: ['pending'], by: 'farmer' },
  rejected: { from: ['pending'], by: 'farmer' },
  shipped: { from: ['accepted'], by: 'farmer' },
  delivered: { from: ['shipped'], by: 'buyer' },
  cancelled: { from: ['pending'], by: 'buyer' },
};
r.patch('/orders/:id', auth(), h(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(Object.keys(transitions)) }), req.body);
  const t = transitions[status];
  await tx(async (run) => {
    const [o] = await run('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [id(req.params.id)]);
    const mine = o && (t.by === 'farmer' ? o.farmer_id : o.buyer_id) === req.user.id;
    if (!mine) fail(404, 'Order not found');
    if (!t.from.includes(o.status)) fail(409, `A ${o.status} order cannot be marked ${status}`);
    if (status === 'accepted' && o.product_id) {
      const rows = await run('UPDATE products SET quantity=quantity-$1 WHERE id=$2 AND quantity>=$1 RETURNING id', [o.quantity, o.product_id]);
      if (!rows.length) fail(409, 'Not enough stock to accept this order');
    }
    await run('UPDATE orders SET status=$1 WHERE id=$2', [status, o.id]);
    await notify(run, t.by === 'farmer' ? o.buyer_id : o.farmer_id, `Order #${o.id} (${o.item_name}) is now ${status}`, '/orders');
  });
  res.json({ ok: true });
}));

// ---- Payments: recorded between buyer and farmer; no money passes through the platform ----
r.post('/orders/:id/payment', auth('buyer'), h(async (req, res) => {
  const d = parse(z.object({ method: z.enum(['upi', 'bank', 'cash']), reference: opt(80) }), req.body);
  const o = await one('SELECT * FROM orders WHERE id=$1 AND buyer_id=$2', [id(req.params.id), req.user.id]);
  if (!o) fail(404, 'Order not found');
  if (!['accepted', 'shipped', 'delivered'].includes(o.status)) fail(409, 'The farmer has to accept the order first');
  if (d.method !== 'cash' && !d.reference) fail(400, 'Enter the transaction reference');
  const row = await one(
    `INSERT INTO payments(order_id,method,reference) VALUES($1,$2,$3)
     ON CONFLICT (order_id) DO UPDATE SET method=$2, reference=$3, status='reported' WHERE payments.status<>'confirmed' RETURNING id`,
    [o.id, d.method, d.reference]);
  if (!row) fail(409, 'This payment is already confirmed');
  await notify(q, o.farmer_id, `Buyer reported payment for order #${o.id}. Check your account and confirm.`, '/orders');
  res.status(201).json({ ok: true });
}));
r.patch('/orders/:id/payment', auth('farmer'), h(async (req, res) => {
  const d = parse(z.object({ status: z.enum(['confirmed', 'disputed']) }), req.body);
  const row = await one(
    `UPDATE payments p SET status=$1 FROM orders o WHERE p.order_id=o.id AND o.id=$2 AND o.farmer_id=$3 AND p.status<>'confirmed' RETURNING o.buyer_id, o.id`,
    [d.status, id(req.params.id), req.user.id]);
  if (!row) fail(404, 'No payment to update');
  await notify(q, row.buyer_id, `Payment for order #${row.id} marked ${d.status}`, '/orders');
  res.json({ ok: true });
}));

r.post('/orders/:id/review', auth('buyer'), h(async (req, res) => {
  const d = parse(z.object({ rating: z.coerce.number().int().min(1).max(5), comment: opt(500) }), req.body);
  const o = await one(`SELECT * FROM orders WHERE id=$1 AND buyer_id=$2 AND status='delivered'`, [id(req.params.id), req.user.id]);
  if (!o) fail(409, 'You can review only delivered orders');
  const row = await one('INSERT INTO reviews(order_id,product_id,buyer_id,rating,comment) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id',
    [o.id, o.product_id, req.user.id, d.rating, d.comment]);
  if (!row) fail(409, 'You already reviewed this order');
  res.status(201).json({ ok: true });
}));

// ---- Auctions ----
export async function settleAuctions() {
  await tx(async (run) => {
    const due = await run(`SELECT * FROM auctions WHERE status='open' AND ends_at<=now() FOR UPDATE SKIP LOCKED`);
    for (const a of due) {
      const [b] = await run(
        `SELECT b.*, u.village, u.district, u.state FROM bids b JOIN users u ON u.id=b.buyer_id WHERE auction_id=$1 AND u.active ORDER BY amount DESC LIMIT 1`, [a.id]);
      await run('UPDATE auctions SET status=$1 WHERE id=$2', [b ? 'sold' : 'unsold', a.id]);
      if (!b) { await notify(run, a.farmer_id, `Auction "${a.title}" ended with no bids`, '/m/auction'); continue; }
      const address = [b.village, b.district, b.state].filter(Boolean).join(', ') || 'Confirm with buyer';
      // Bid amount is per unit. The winning bid is a commitment on both sides, so the order starts accepted.
      await run(
        `INSERT INTO orders(auction_id,buyer_id,farmer_id,item_name,unit,quantity,unit_price,total,address,status)
         VALUES($1,$2,$3,$4,$5,$6,$7,ROUND($6::numeric*$7::numeric,2),$8,'accepted')`,
        [a.id, b.buyer_id, a.farmer_id, a.title, a.unit, a.quantity, b.amount, address]);
      await notify(run, a.farmer_id, `Auction "${a.title}" sold at ₹${b.amount} per ${a.unit}`, '/orders');
      await notify(run, b.buyer_id, `You won the auction "${a.title}"`, '/orders');
    }
  });
}

r.get('/auctions', h(async (req, res) => {
  await settleAuctions();
  res.json(await q(
    `SELECT a.*, u.name AS farmer_name, (SELECT MAX(amount) FROM bids WHERE auction_id=a.id) AS top_bid,
       (SELECT COUNT(*)::int FROM bids WHERE auction_id=a.id) AS bid_count
     FROM auctions a JOIN users u ON u.id=a.farmer_id WHERE u.active AND a.status<>'cancelled' ORDER BY (a.status='open') DESC, a.ends_at LIMIT 60`));
}));
r.post('/auctions', auth('farmer'), h(async (req, res) => {
  const d = parse(z.object({ title: str(100), unit: z.enum(['kg', 'quintal', 'tonne']), quantity: num, start_price: num, district: str(60), hours: z.coerce.number().min(1).max(336) }), req.body);
  res.status(201).json(await one(
    `INSERT INTO auctions(farmer_id,title,unit,quantity,start_price,district,ends_at) VALUES($1,$2,$3,$4,$5,$6,now()+($7||' hours')::interval) RETURNING *`,
    [req.user.id, d.title, d.unit, d.quantity, d.start_price, d.district, String(d.hours)]));
}));
r.post('/auctions/:id/bids', auth('buyer'), h(async (req, res) => {
  const d = parse(z.object({ amount: num }), req.body);
  await tx(async (run) => {
    const [a] = await run('SELECT *, ends_at<=now() AS ended FROM auctions WHERE id=$1 FOR UPDATE', [id(req.params.id)]);
    if (!a) fail(404, 'Auction not found');
    if (a.status !== 'open' || a.ended) fail(409, 'This auction has ended');
    const [{ top }] = await run('SELECT MAX(amount) AS top FROM bids WHERE auction_id=$1', [a.id]);
    if (top === null ? d.amount < a.start_price : d.amount <= top) fail(400, top === null ? `Bid at least ₹${a.start_price}` : `Bid more than ₹${top}`);
    await run('INSERT INTO bids(auction_id,buyer_id,amount) VALUES($1,$2,$3)', [a.id, req.user.id, d.amount]);
    await notify(run, a.farmer_id, `New bid ₹${d.amount} on "${a.title}"`, '/m/auction');
  });
  res.status(201).json({ ok: true });
}));
r.delete('/auctions/:id', auth('farmer'), h(async (req, res) => {
  const row = await one(
    `UPDATE auctions SET status='cancelled' WHERE id=$1 AND farmer_id=$2 AND status='open' AND NOT EXISTS (SELECT 1 FROM bids WHERE auction_id=$1) RETURNING id`,
    [id(req.params.id), req.user.id]);
  if (!row) fail(409, 'Only an open auction without bids can be cancelled');
  res.json({ ok: true });
}));

export default r;
