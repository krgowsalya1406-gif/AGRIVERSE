// Runs against a real PostgreSQL database (TEST_DATABASE_URL), which it wipes first.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://agriverse:agriverse@localhost:5432/agriverse_test';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'admin-password-1';
process.env.AUTH_RATE_LIMIT = '1000';
delete process.env.ANTHROPIC_API_KEY;
delete process.env.DATA_GOV_API_KEY;

const { pool } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
let server, base, stub;

before(async () => {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  server = (await createApp()).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server.close(); stub?.close(); await pool.end(); });

function client() {
  let cookie = '';
  return async (method, url, body, headers = {}) => {
    const form = body instanceof FormData;
    const res = await fetch(base + url, {
      method,
      headers: { 'x-agriverse': '1', cookie, ...(body && !form ? { 'content-type': 'application/json' } : {}), ...headers },
      body: form ? body : body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await res.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, data, headers: res.headers };
  };
}
const signup = async (role, email) => {
  const c = client();
  const r = await c('POST', '/auth/signup', { name: `Test ${role}`, email, mobile: '9876543210', password: 'password123', confirmPassword: 'password123', state: 'Tamil Nadu', district: 'Madurai', village: 'Melur', language: 'en', role });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  c.id = r.data.user.id;
  return c;
};
let farmer, farmer2, buyer, buyer2, provider, admin;

test('auth: signup, validation, roles, login and logout', async () => {
  farmer = await signup('farmer', 'f@test.local');
  farmer2 = await signup('farmer', 'f2@test.local');
  buyer = await signup('buyer', 'b@test.local');
  buyer2 = await signup('buyer', 'b2@test.local');
  provider = await signup('provider', 'p@test.local');
  const anon = client();
  const bad = { name: 'x', email: 'evil@test.local', mobile: '9876543210', password: 'password123', confirmPassword: 'password123', state: 's', district: 'd', language: 'en', role: 'admin' };
  assert.equal((await anon('POST', '/auth/signup', bad)).status, 400, 'cannot self-register as admin');
  assert.equal((await anon('POST', '/auth/signup', { ...bad, role: 'farmer', confirmPassword: 'nope' })).status, 400);
  assert.equal((await anon('POST', '/auth/signup', { ...bad, role: 'farmer', email: 'F@test.local' })).status, 409);
  assert.equal((await anon('POST', '/auth/login', { email: 'f@test.local', password: 'wrong' })).status, 401);
  const ok = await anon('POST', '/auth/login', { email: 'f@test.local', password: 'password123', remember: true });
  assert.match(ok.headers.get('set-cookie'), /Expires=.*HttpOnly/);
  assert.equal(ok.data.user.password_hash, undefined);
  await anon('POST', '/auth/logout');
  assert.equal((await anon('GET', '/auth/me')).data.user, null);
  assert.equal((await farmer('POST', '/crops', { name: 'x' }, { 'x-agriverse': '' })).status, 403, 'CSRF header required');
  admin = client();
  assert.equal((await admin('POST', '/auth/login', { email: 'admin@test.local', password: 'admin-password-1' })).status, 200);
});

test('farm data is private to its owner', async () => {
  const crop = (await farmer('POST', '/crops', { name: 'Paddy', area_acres: 2, sown_date: '2026-10-01' })).data;
  const rec = (await farmer('POST', '/records', { module: 'irrigation', title: 'Irrigate', due_date: '2026-12-26', data: { method: 'drip' }, crop_id: crop.id })).data;
  await farmer('POST', '/expenses', { category: 'Seeds', amount: 1200, spent_on: '2026-10-01' });
  assert.equal((await farmer2('GET', '/records?module=irrigation')).data.length, 0);
  assert.equal((await farmer2('DELETE', `/records/${rec.id}`)).status, 404);
  assert.equal((await farmer2('DELETE', `/crops/${crop.id}`)).status, 404);
  assert.equal((await farmer2('POST', '/expenses', { category: 'x', amount: 1, spent_on: '2026-10-01', crop_id: crop.id })).status, 400);
  assert.equal((await client()('GET', '/crops')).status, 401);
  assert.equal((await farmer('PATCH', `/records/${rec.id}`, { done: true })).data.done, true);
  assert.equal((await farmer('GET', '/dashboard')).data.money.expenses, 1200);
  assert.equal((await farmer('POST', '/expenses', { category: 'x', amount: 1, spent_on: '2026-02-30' })).status, 400);
});

test('marketplace: listing, order, stock, payment, review', async () => {
  const fd = new FormData();
  Object.entries({ name: 'Ponni rice', category: 'grains', unit: 'kg', quantity: '100', price: '55', district: 'Madurai' }).forEach(([k, v]) => fd.set(k, v));
  fd.set('image', new Blob([Buffer.from('<svg onload=alert(1)>')], { type: 'image/png' }), 'a.png');
  assert.equal((await farmer('POST', '/products', fd)).status, 400, 'fake image rejected');
  fd.set('image', new Blob([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0])], { type: 'image/png' }), 'a.png');
  const p = (await farmer('POST', '/products', fd)).data;
  assert.ok(p.image_id);
  assert.equal((await buyer('POST', '/products', fd)).status, 403);
  assert.equal((await client()('GET', `/products/${p.id}`)).data.farmer_mobile, null);
  assert.equal((await buyer('GET', '/products?search=ponni&district=madu')).data.length, 1);
  assert.equal((await farmer('POST', '/orders', { product_id: p.id, quantity: 1, address: 'x' })).status, 403);
  assert.equal((await buyer('POST', '/orders', { product_id: p.id, quantity: 500, address: 'x' })).status, 400);
  const o = (await buyer('POST', '/orders', { product_id: p.id, quantity: 60, address: 'Chennai' })).data;
  const o2 = (await buyer2('POST', '/orders', { product_id: p.id, quantity: 60, address: 'Trichy' })).data;
  assert.equal(o.total, 3300);
  assert.equal((await farmer2('PATCH', `/orders/${o.id}`, { status: 'accepted' })).status, 404);
  assert.equal((await buyer('PATCH', `/orders/${o.id}`, { status: 'accepted' })).status, 404);
  assert.equal((await buyer('POST', `/orders/${o.id}/payment`, { method: 'cash' })).status, 409);
  assert.equal((await farmer('PATCH', `/orders/${o.id}`, { status: 'accepted' })).status, 200);
  assert.equal((await farmer('PATCH', `/orders/${o2.id}`, { status: 'accepted' })).status, 409, 'no overselling');
  assert.equal((await buyer('GET', `/products/${p.id}`)).data.quantity, 40);
  assert.equal((await buyer('POST', `/orders/${o.id}/review`, { rating: 5 })).status, 409);
  assert.equal((await farmer('PATCH', `/orders/${o.id}`, { status: 'shipped' })).status, 200);
  assert.equal((await buyer('PATCH', `/orders/${o.id}`, { status: 'delivered' })).status, 200);
  assert.equal((await buyer('POST', `/orders/${o.id}/payment`, { method: 'upi', reference: 'UTR1' })).status, 201);
  assert.equal((await farmer('PATCH', `/orders/${o.id}/payment`, { status: 'confirmed' })).status, 200);
  assert.equal((await buyer('POST', `/orders/${o.id}/review`, { rating: 5, comment: 'Good' })).status, 201);
  assert.equal((await buyer('POST', `/orders/${o.id}/review`, { rating: 1 })).status, 409);
  assert.equal((await farmer('GET', '/summary')).data.salesReceived, 3300);
  assert.ok((await farmer('GET', '/notifications')).data.length >= 2);
});

test('auction settles to the highest bidder once', async () => {
  const a = (await farmer('POST', '/auctions', { title: 'Turmeric', unit: 'quintal', quantity: 10, start_price: 8000, district: 'Erode', hours: 24 })).data;
  assert.equal((await buyer('POST', `/auctions/${a.id}/bids`, { amount: 100 })).status, 400);
  assert.equal((await buyer('POST', `/auctions/${a.id}/bids`, { amount: 8000 })).status, 201);
  assert.equal((await buyer2('POST', `/auctions/${a.id}/bids`, { amount: 8000 })).status, 400);
  assert.equal((await buyer2('POST', `/auctions/${a.id}/bids`, { amount: 8500 })).status, 201);
  assert.equal((await farmer('DELETE', `/auctions/${a.id}`)).status, 409);
  await pool.query(`UPDATE auctions SET ends_at=now()-interval '1 second' WHERE id=$1`, [a.id]);
  await client()('GET', '/auctions'); await client()('GET', '/auctions');
  const won = (await buyer2('GET', '/orders')).data.filter((o) => o.auction_id === a.id);
  assert.equal(won.length, 1);
  assert.equal(won[0].total, 85000);
});

test('services and bookings enforce ownership', async () => {
  const listing = { category: 'transport', title: 'Mini truck', district: 'Madurai', phone: '9876543210', price: 25, price_unit: 'km' };
  assert.equal((await buyer('POST', '/listings', listing)).status, 403);
  const l = (await provider('POST', '/listings', listing)).data;
  assert.equal((await client()('GET', '/listings?category=transport')).data[0].phone, undefined);
  assert.equal((await farmer('POST', `/listings/${l.id}/bookings`, { needed_on: '2027-01-05' })).status, 201);
  const b = (await provider('GET', '/bookings')).data[0];
  assert.equal((await farmer('PATCH', `/bookings/${b.id}`, { status: 'accepted' })).status, 409);
  assert.equal((await farmer2('PATCH', `/bookings/${b.id}`, { status: 'cancelled' })).status, 404);
  assert.equal((await provider('PATCH', `/bookings/${b.id}`, { status: 'accepted' })).status, 200);
});

test('community, admin permissions and reports', async () => {
  assert.equal((await farmer('POST', '/posts', { type: 'announcement', title: 't', body: 'b' })).status, 403);
  const post = (await farmer('POST', '/posts', { type: 'question', title: '=HYPERLINK("x")', body: 'How?' })).data;
  assert.equal((await farmer2('DELETE', `/posts/${post.id}`)).status, 404);
  for (const c of [farmer, buyer, provider]) assert.equal((await c('GET', '/admin/analytics')).status, 403);
  assert.ok((await admin('GET', '/admin/analytics')).data.counts.users >= 6);
  assert.match((await admin('GET', '/admin/report/posts')).data, /"'=HYPERLINK/);
  assert.equal((await admin('GET', '/admin/list/constructor')).status, 404);
  assert.equal((await admin('PATCH', `/admin/users/${farmer2.id}`, { active: false })).status, 200);
  assert.equal((await farmer2('GET', '/crops')).status, 401, 'disabled user is signed out');
  assert.ok((await client()('GET', '/schemes')).data.length >= 10);
});

test('unconfigured integrations say so and never fake results', async () => {
  const s = (await client()('GET', '/status')).data;
  assert.deepEqual(s, { ai: false, prices: false, google: false, email: false });
  const ai = await farmer('POST', '/ai/chat', { question: 'hello' });
  assert.equal(ai.status, 503);
  assert.equal(ai.data.answer, undefined);
  assert.equal((await client()('GET', '/prices')).status, 503);
  assert.equal((await client()('POST', '/auth/forgot', { email: 'f@test.local' })).status, 503);
});

test('configured AI, weather and prices call the provider (local stand-in)', async () => {
  const seen = [];
  stub = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen.push({ url: req.url, body });
      res.setHeader('content-type', 'application/json');
      if (req.url.startsWith('/v1/messages')) res.end(JSON.stringify({ content: [{ type: 'text', text: 'stub answer' }] }));
      else if (req.url.startsWith('/geo')) res.end(JSON.stringify({ results: [{ latitude: 9.9, longitude: 78.1, name: 'Madurai' }] }));
      else if (req.url.startsWith('/wx')) res.end(JSON.stringify({ current: {}, daily: { time: ['2026-12-25'], precipitation_sum: [80], temperature_2m_max: [30], temperature_2m_min: [22], wind_speed_10m_max: [10] } }));
      else res.end(JSON.stringify({ records: [{ commodity: 'Rice' }] }));
    });
  }).listen(0);
  const u = `http://localhost:${stub.address().port}`;
  Object.assign(process.env, { ANTHROPIC_API_KEY: 'k', ANTHROPIC_BASE_URL: u, GEOCODE_URL: `${u}/geo`, WEATHER_URL: `${u}/wx`, DATA_GOV_API_KEY: 'k', PRICES_URL: `${u}/prices` });
  assert.equal((await farmer('POST', '/ai/chat', { question: 'hello', language: 'ta' })).data.answer, 'stub answer');
  assert.match(seen.at(-1).body, /Reply in Tamil/);
  assert.equal((await farmer('POST', '/ai/disease', { question: 'what is this' })).status, 400, 'photo required');
  const w = await farmer('GET', '/weather');
  assert.equal(w.data.alerts.length, 1);
  assert.equal((await farmer('GET', '/prices?commodity=Rice')).data.records.length, 1);
});
