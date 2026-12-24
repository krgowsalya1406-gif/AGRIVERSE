// External services: AI (Anthropic), weather (Open-Meteo), mandi prices (data.gov.in).
// Nothing here ever invents a result: if a service is missing or fails, the API says so.
import { Router } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { q, one } from '../db.js';
import { h, parse, str, fail, auth } from '../util.js';
import { sniff } from './market.js';
import { googleReady } from './auth.js';

const r = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } });
const env = (k, d) => process.env[k] || d;

r.get('/status', (req, res) => res.json({
  ai: Boolean(process.env.ANTHROPIC_API_KEY),
  prices: Boolean(process.env.DATA_GOV_API_KEY),
  google: googleReady(),
  email: Boolean(process.env.SMTP_URL && process.env.APP_URL),
}));

const BASE = `You are the farming assistant inside AGRIVERSE, used by farmers in India.
Answer in plain, short sentences with practical steps. State how confident you are and what you cannot tell from the information given.
Never invent measurements, prices or weather. For pesticides and other chemicals, name the active ingredient only when you are confident,
tell the farmer to follow the label and confirm with the local agriculture officer or Krishi Vigyan Kendra, and never suggest banned products.`;

const IMAGE = 'Look at the photo. If it is not a crop, plant, insect or soil photo, or is too unclear, say so and ask for a better one. Otherwise give: what you see, the most likely cause with your confidence (low/medium/high), other possibilities, what to do now, and how to prevent it.';

export const TOOLS = {
  'plant-doctor': `Act as a plant doctor. ${IMAGE}`,
  disease: `Identify any crop disease. ${IMAGE}`,
  pest: `Identify any pest or pest damage, preferring integrated pest management. ${IMAGE}`,
  weed: `Identify the weed and give control options. ${IMAGE}`,
  soil: 'Interpret the soil test values or description and recommend corrections. Ask for a lab test if values are missing.',
  crop: 'Recommend suitable crops with reasons, water need, duration and main risks.',
  fertilizer: 'Give a fertiliser plan with organic options. Recommend a soil test if there are no values.',
  yield: 'Estimate a likely yield range, and list the assumptions. Make clear it is an estimate.',
  profit: 'Estimate costs, revenue and profit as ranges. Use only prices the farmer gave; otherwise show the formula and ask for them.',
  weather: 'Give farm work advice for the coming days using only the forecast supplied. If no forecast is supplied, say so.',
  irrigation: 'Recommend an irrigation schedule considering crop, stage, soil and the forecast if supplied.',
  harvest: 'Estimate the harvest window and the signs of maturity to check.',
  planner: 'Make a dated, week-by-week farming plan.',
  chat: 'Answer the farmer\'s question.',
};

const LANG = { en: 'English', ta: 'Tamil', hi: 'Hindi' };
const aiLimit = rateLimit({ windowMs: 3600_000, limit: Number(env('AI_HOURLY_LIMIT', 30)), keyGenerator: (req) => String(req.user.id), message: { error: 'Hourly AI limit reached. Try again later.' } });

r.post('/ai/:tool', auth(), aiLimit, upload.single('image'), h(async (req, res) => {
  const tool = req.params.tool;
  if (!Object.hasOwn(TOOLS, tool)) fail(404, 'Unknown AI tool');
  if (!process.env.ANTHROPIC_API_KEY) fail(503, 'AI is not configured on this server. The administrator needs to set ANTHROPIC_API_KEY.');
  const d = parse(z.object({ question: str(3000), language: z.enum(['en', 'ta', 'hi']).default('en'), forecast: z.string().max(2000).optional() }), req.body);

  const needsImage = ['plant-doctor', 'disease', 'pest', 'weed'].includes(tool);
  const content = [];
  if (req.file) {
    const mime = sniff(req.file.buffer);
    if (!mime) fail(400, 'Photo must be a JPEG, PNG or WebP image');
    content.push({ type: 'image', source: { type: 'base64', media_type: mime, data: req.file.buffer.toString('base64') } });
  } else if (needsImage) fail(400, 'Please attach a photo');

  const farm = await one('SELECT area_acres,soil_type,water_source FROM farmer_profiles WHERE user_id=$1', [req.user.id]);
  const crops = await q(`SELECT name,variety,area_acres,sown_date,stage FROM crops WHERE user_id=$1 AND stage<>'harvested' LIMIT 10`, [req.user.id]);
  const context = JSON.stringify({ today: new Date().toISOString().slice(0, 10), district: req.user.district, state: req.user.state, farm, crops, forecast: d.forecast });
  content.push({ type: 'text', text: `Farm context: ${context}\n\nFarmer's request: ${d.question}` });

  let out;
  try {
    const resp = await fetch(`${env('ANTHROPIC_BASE_URL', 'https://api.anthropic.com')}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: env('AI_MODEL', 'claude-sonnet-5-6'), max_tokens: 1500, system: `${BASE}\n${TOOLS[tool]}\nReply in ${LANG[d.language]}.`, messages: [{ role: 'user', content }] }),
      signal: AbortSignal.timeout(60_000),
    });
    out = await resp.json();
    if (!resp.ok) throw new Error(out?.error?.message || resp.status);
  } catch (e) {
    console.error('AI request failed:', e.message);
    fail(502, 'The AI service did not respond. Please try again.');
  }
  const answer = out.content?.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  if (!answer) fail(502, 'The AI service returned no answer.');
  res.json({ answer });
}));

// ---- Weather ----
const cache = new Map();
async function getJson(url, ttlMs) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data;
  const resp = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = await resp.json();
  if (cache.size > 500) cache.clear();
  cache.set(url, { at: Date.now(), data });
  return data;
}

export function alertsFor(daily) {
  const out = [];
  daily.time.forEach((day, i) => {
    if (daily.precipitation_sum[i] >= 64.5) out.push({ day, text: `Heavy rain forecast (${daily.precipitation_sum[i]} mm). Clear field drains and delay spraying.` });
    if (daily.temperature_2m_max[i] >= 40) out.push({ day, text: `Very hot (${daily.temperature_2m_max[i]}°C). Irrigate in the morning or evening and shade livestock.` });
    if (daily.wind_speed_10m_max[i] >= 40) out.push({ day, text: `Strong wind (${daily.wind_speed_10m_max[i]} km/h). Support tall crops and avoid spraying.` });
    if (daily.temperature_2m_min[i] <= 4) out.push({ day, text: `Cold night (${daily.temperature_2m_min[i]}°C). Protect frost-sensitive crops.` });
  });
  return out;
}

// District spellings the geocoder does not know, mapped to the names it does.
const PLACE_NAMES = { kanyakumari: 'Kanniyakumari', kanniyakumari: 'Kanniyakumari', nilgiris: 'Udhagamandalam', 'the nilgiris': 'Udhagamandalam', sivagangai: 'Sivaganga', kancheepuram: 'Kanchipuram' };

r.get('/weather', h(async (req, res) => {
  let { lat, lon, place } = req.query;
  let name = 'Your location';
  try {
    if (!(lat && lon)) {
      const search = String(place || req.user?.district || '').slice(0, 80);
      if (!search) fail(400, 'Enter a town or district');
      const geo = await getJson(`${env('GEOCODE_URL', 'https://geocoding-api.open-meteo.com/v1/search')}?name=${encodeURIComponent(PLACE_NAMES[search.trim().toLowerCase()] || search.trim())}&count=1&countryCode=IN`, 86400_000);
      const g = geo.results?.[0];
      if (!g) fail(404, `Could not find "${search}"`);
      ({ latitude: lat, longitude: lon } = g);
      name = [g.name, g.admin1].filter(Boolean).join(', ');
    }
    const c = parse(z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180) }), { lat, lon });
    const data = await getJson(`${env('WEATHER_URL', 'https://api.open-meteo.com/v1/forecast')}?latitude=${c.lat.toFixed(3)}&longitude=${c.lon.toFixed(3)}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&timezone=Asia%2FKolkata&forecast_days=7`, 1800_000);
    res.json({ name, current: data.current, daily: data.daily, alerts: alertsFor(data.daily), source: 'Open-Meteo' });
  } catch (e) {
    if (e.status) throw e;
    console.error('Weather failed:', e.message);
    fail(502, 'Weather service is unreachable right now.');
  }
}));

r.get('/prices', h(async (req, res) => {
  if (!process.env.DATA_GOV_API_KEY) fail(503, 'Live market prices are not configured. The administrator needs a free data.gov.in API key (DATA_GOV_API_KEY).');
  const p = new URLSearchParams({ 'api-key': process.env.DATA_GOV_API_KEY, format: 'json', limit: '100' });
  for (const k of ['state', 'district', 'commodity']) if (req.query[k]) p.set(`filters[${k}]`, String(req.query[k]).slice(0, 60));
  try {
    const data = await getJson(`${env('PRICES_URL', 'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070')}?${p}`, 900_000);
    res.json({ records: data.records || [], source: 'data.gov.in (AGMARKNET)' });
  } catch (e) {
    console.error('Prices failed:', e.message);
    fail(502, 'The government price service is unreachable right now.');
  }
}));

export default r;
