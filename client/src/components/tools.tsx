// Calculators and interactive tools. These are formulas, not AI, and say what they assume.
import { useState, type ReactNode } from 'react';
import { MapPin } from 'lucide-react';
import { api, inr, day } from '../lib/api';
import { useApp } from '../lib/app';
import { useLoad } from '../lib/useLoad';
import { Form, State, Empty, NeedSignIn } from './ui';

type Input = [key: string, label: string, initial: number | string, options?: string[]];

function Calc({ title, inputs, run, note }: { title: string; inputs: Input[]; note?: string; run: (v: Record<string, number>, raw: Record<string, string>) => [string, string][] }) {
  const [raw, set] = useState<Record<string, string>>(Object.fromEntries(inputs.map(([k, , v]) => [k, String(v)])));
  const nums = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Math.max(0, Number(v) || 0)]));
  const results = run(nums, raw);
  return (
    <div className="card space-y-3">
      <h3 className="text-lg font-semibold">{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {inputs.map(([k, label, , options]) => (
          <label key={k}><span className="label">{label}</span>
            {options
              ? <select className="input" value={raw[k]} onChange={(e) => set({ ...raw, [k]: e.target.value })}>{options.map((o) => <option key={o}>{o}</option>)}</select>
              : <input className="input" type={k === 'date' ? 'date' : 'number'} min="0" step="any" value={raw[k]} onChange={(e) => set({ ...raw, [k]: e.target.value })} />}
          </label>
        ))}
      </div>
      <dl className="rounded-xl bg-leaf-50 p-4" aria-live="polite">
        {results.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-0.5"><dt>{k}</dt><dd className="text-right font-bold text-leaf-900">{v}</dd></div>)}
      </dl>
      {note && <p className="text-xs text-stone-500">{note}</p>}
    </div>
  );
}
const r = (x: number, d = 1) => (Number.isFinite(x) ? x.toLocaleString('en-IN', { maximumFractionDigits: d }) : '—');

// Typical starting values only; every field is editable.
const SEED: Record<string, number> = { 'Paddy (transplanted)': 20, Wheat: 40, Maize: 8, Groundnut: 50, 'Black gram': 8, Cotton: 1.5, Sunflower: 3 };
const DAYS: Record<string, number> = { 'Paddy (medium)': 135, Wheat: 120, Maize: 110, Groundnut: 110, 'Black gram': 70, Cotton: 170, Tomato: 120, 'Sugarcane': 360 };

function SeedRate() {
  const [crop, setCrop] = useState(Object.keys(SEED)[0]);
  return (
    <div>
      <label className="mb-2 block"><span className="label">Crop (sets a typical seed rate)</span><select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>{Object.keys(SEED).map((c) => <option key={c}>{c}</option>)}</select></label>
      <Calc key={crop} title="Seed quantity calculator" inputs={[['acres', 'Area (acres)', 1], ['rate', 'Seed rate (kg/acre)', SEED[crop]], ['germ', 'Germination %', 85], ['price', 'Price per kg (₹)', 0]]}
        note="Adjusted against an 80% germination standard. Confirm the seed rate for your variety locally."
        run={(v) => { const kg = v.acres * v.rate * (v.germ ? 80 / Math.min(v.germ, 100) : NaN); return [['Seed needed', `${r(kg)} kg`], ['Estimated cost', Number.isFinite(kg) ? inr(kg * v.price) : '—']]; }} />
    </div>
  );
}

function LandMapper() {
  const [pts, setPts] = useState<[number, number][]>([]);
  const [msg, setMsg] = useState('');
  const add = () => {
    if (!navigator.geolocation) return setMsg('This device has no location service.');
    setMsg('Getting location…');
    navigator.geolocation.getCurrentPosition(
      (p) => { setPts((x) => [...x, [p.coords.latitude, p.coords.longitude]]); setMsg(`Point added (accuracy ±${Math.round(p.coords.accuracy)} m)`); },
      () => setMsg('Location permission is needed to map the field.'), { enableHighAccuracy: true });
  };
  // Local flat projection, fine for farm-sized fields.
  const lat0 = pts[0]?.[0] ?? 0;
  const xy = pts.map(([la, lo]) => [(lo - (pts[0]?.[1] ?? 0)) * 111320 * Math.cos((lat0 * Math.PI) / 180), (la - lat0) * 110540]);
  const area = Math.abs(xy.reduce((s, [x, y], i) => { const [a, b] = xy[(i + 1) % xy.length]; return s + x * b - a * y; }, 0)) / 2;
  const xs = xy.map((p) => p[0]), ys = xy.map((p) => p[1]);
  const size = Math.max(Math.max(...xs, 1) - Math.min(...xs, 0), Math.max(...ys, 1) - Math.min(...ys, 0));
  const poly = xy.map(([x, y]) => `${10 + ((x - Math.min(...xs)) / size) * 180},${190 - ((y - Math.min(...ys)) / size) * 180}`).join(' ');
  return (
    <div className="card space-y-3">
      <h3 className="text-lg font-semibold">Map your field by walking it</h3>
      <p className="text-sm text-stone-600">Stand at each corner, in order, and tap “Add corner”.</p>
      <div className="flex flex-wrap gap-2"><button className="btn" onClick={add}><MapPin size={18} aria-hidden />Add corner</button><button className="btn-light" onClick={() => { setPts([]); setMsg(''); }}>Clear</button></div>
      {msg && <p className="text-sm">{msg}</p>}
      {pts.length > 1 && <svg viewBox="0 0 200 200" className="mx-auto h-48 rounded-xl bg-soil-100"><polygon points={poly} className="fill-leaf-200 stroke-leaf-700" strokeWidth="2" /></svg>}
      <p className="font-bold text-leaf-900">{pts.length < 3 ? `${pts.length} corner(s) — need at least 3` : `${r(area / 4046.86, 2)} acres · ${r(area / 10000, 3)} hectares`}</p>
      <p className="text-xs text-stone-500">Phone GPS is approximate. Use official survey records for legal measurements.</p>
    </div>
  );
}

export function Crops() {
  const { user } = useApp();
  const { data, error, loading, reload } = useLoad<any[]>(user ? '/crops' : null);
  const [edit, setEdit] = useState<any>(null);
  if (!user) return <NeedSignIn what="track your crops" />;
  return (
    <div className="card space-y-4">
      <h3 className="text-lg font-semibold">My crops</h3>
      <State loading={loading} error={error} />
      {data?.length === 0 && <Empty>No crops yet. Add your first below.</Empty>}
      <ul className="divide-y divide-stone-100">
        {data?.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div><b>{c.name}</b> {c.variety && <span className="text-stone-500">({c.variety})</span>}
              <div className="text-sm text-stone-600">{c.area_acres ?? '—'} acres · sown {day(c.sown_date)} · harvest {day(c.expected_harvest)}</div></div>
            <div className="flex items-center gap-2"><span className="badge">{c.stage}</span>
              <span className={`badge ${c.health !== 'healthy' ? '!bg-amber-100 !text-amber-800' : ''}`}>{c.health}</span>
              <button className="btn-light btn-sm" onClick={() => setEdit(c)}>Edit</button>
              <button className="btn-light btn-sm" onClick={() => confirm(`Delete ${c.name}?`) && api(`/crops/${c.id}`, 'DELETE').then(reload)}>Delete</button></div>
          </li>
        ))}
      </ul>
      <h4 className="font-semibold">{edit ? `Edit ${edit.name}` : 'Add a crop'}</h4>
      <Form key={edit?.id ?? 'new'} submit={edit ? 'Save changes' : 'Add crop'} fields={[
        { name: 'name', label: 'Crop', required: true, value: edit?.name }, { name: 'variety', label: 'Variety', value: edit?.variety ?? '' },
        { name: 'area_acres', label: 'Area (acres)', type: 'number', value: edit?.area_acres ?? '' },
        { name: 'sown_date', label: 'Sown on', type: 'date', value: edit?.sown_date ?? '' },
        { name: 'expected_harvest', label: 'Expected harvest', type: 'date', value: edit?.expected_harvest ?? '' },
        { name: 'stage', label: 'Stage', value: edit?.stage ?? 'sown', options: ['planned', 'sown', 'vegetative', 'flowering', 'maturity', 'harvested'] },
        { name: 'health', label: 'Health', value: edit?.health ?? 'healthy', options: ['healthy', 'watch', 'affected'] },
      ]} onSubmit={async (v) => { await api(edit ? `/crops/${edit.id}` : '/crops', edit ? 'PUT' : 'POST', v); setEdit(null); reload(); }} />
    </div>
  );
}

export const TOOLS: Record<string, () => ReactNode> = {
  seedrate: () => <SeedRate />,
  landmap: () => <LandMapper />,
  crops: () => <Crops />,
  ph: () => <Calc title="Soil pH guide" inputs={[['ph', 'Soil pH', 7]]} run={({ ph }) => [['Reading', ph < 6 ? 'Acidic' : ph <= 7.5 ? 'Suitable for most crops' : ph <= 8.5 ? 'Slightly alkaline' : 'Alkaline / possibly sodic'], ['Next step', ph < 6 ? 'Lime as per soil test' : ph > 8.5 ? 'Gypsum as per soil test' : 'Keep adding organic matter']]} />,
  fertilizer: () => <Calc title="Fertiliser bag calculator" inputs={[['acres', 'Area (acres)', 1], ['n', 'N needed (kg/acre)', 40], ['p', 'P₂O₅ needed (kg/acre)', 20], ['k', 'K₂O needed (kg/acre)', 16]]}
    note="Enter the dose from your Soil Health Card. DAP supplies P first; urea covers the remaining N. Urea bag 45 kg, DAP and MOP bags 50 kg."
    run={({ acres, n, p, k }) => { const dap = (p * acres) / 0.46; const urea = Math.max(0, n * acres - dap * 0.18) / 0.46; const mop = (k * acres) / 0.6; return [['Urea', `${r(urea)} kg (${r(urea / 45)} bags)`], ['DAP', `${r(dap)} kg (${r(dap / 50)} bags)`], ['MOP', `${r(mop)} kg (${r(mop / 50)} bags)`]]; }} />,
  drip: () => <Calc title="Drip irrigation run time" inputs={[['plants', 'Number of plants', 1000], ['need', 'Water per plant per day (litres)', 4], ['emitters', 'Drippers per plant', 1], ['flow', 'Dripper flow (litres/hour)', 4]]}
    run={({ plants, need, emitters, flow }) => [['Daily water', `${r(plants * need, 0)} litres`], ['Run time per day', emitters && flow ? `${r(need / (emitters * flow), 2)} hours` : '—']]} />,
  harvestdate: () => <HarvestDate />,
  yield: () => <Calc title="Yield from sample cuts" inputs={[['sample', 'Sample weight (kg)', 2.5], ['area', 'Sample area (m²)', 5], ['acres', 'Field area (acres)', 1], ['loss', 'Expected losses %', 10]]}
    note="Cut several representative plots, weigh after drying, and enter the average."
    run={({ sample, area, acres, loss }) => { const kg = area ? (sample / area) * 4046.86 * acres * (1 - Math.min(loss, 100) / 100) : NaN; return [['Estimated yield', `${r(kg, 0)} kg`], ['In quintals', r(kg / 100)]]; }} />,
  profit: () => <Calc title="Profit calculator" inputs={[['yield', 'Yield (quintals)', 20], ['price', 'Price per quintal (₹)', 2300], ['seed', 'Seed cost (₹)', 0], ['fert', 'Fertiliser & chemicals (₹)', 0], ['labour', 'Labour (₹)', 0], ['other', 'Machinery, water, transport (₹)', 0]]}
    run={(v) => { const rev = v.yield * v.price, cost = v.seed + v.fert + v.labour + v.other; return [['Revenue', inr(rev)], ['Total cost', inr(cost)], ['Profit', inr(rev - cost)], ['Break-even price per quintal', v.yield ? inr(cost / v.yield) : '—']]; }} />,
  emi: () => <Calc title="Loan EMI calculator" inputs={[['p', 'Loan amount (₹)', 100000], ['rate', 'Interest % per year', 9], ['months', 'Months', 36]]}
    note="For monthly-instalment term loans. KCC crop loans are usually repaid after harvest instead."
    run={({ p, rate, months }) => { const i = rate / 1200; const emi = !months ? NaN : i ? (p * i) / (1 - (1 + i) ** -months) : p / months; return [['Monthly instalment', Number.isFinite(emi) ? inr(emi) : '—'], ['Total interest', Number.isFinite(emi) ? inr(emi * months - p) : '—']]; }} />,
  premium: () => <Calc title="PMFBY farmer premium" inputs={[['sum', 'Sum insured (₹)', 50000], ['season', 'Crop type', 'Kharif', ['Kharif', 'Rabi', 'Commercial / horticultural']]]}
    note="Indicative. Some states charge farmers less. The official calculator on pmfby.gov.in is final."
    run={({ sum }, raw) => { const rate = raw.season === 'Kharif' ? 2 : raw.season === 'Rabi' ? 1.5 : 5; return [['Rate', `${rate}%`], ['You pay', inr((sum * rate) / 100)]]; }} />,
  dripsubsidy: () => <Calc title="Micro-irrigation assistance estimate" inputs={[['cost', 'Approved system cost (₹)', 100000], ['cat', 'Farmer category', 'Small / marginal', ['Small / marginal', 'Other']]]}
    note="Per Drop More Crop pattern of 55% / 45%, applied to the approved unit cost. State top-ups and ceilings vary."
    run={({ cost }, raw) => { const a = cost * (raw.cat === 'Other' ? 0.45 : 0.55); return [['Assistance', inr(a)], ['Your share', inr(cost - a)]]; }} />,
  compost: () => <Calc title="Compost estimate" inputs={[['waste', 'Farm waste (kg)', 1000], ['pct', 'Compost recovery %', 40], ['days', 'Days to mature', 60]]} run={({ waste, pct, days }) => [['Compost', `${r((waste * pct) / 100, 0)} kg`], ['Ready around', day(new Date(Date.now() + days * 86400000).toISOString())]]} />,
  rain: () => <Calc title="Rainwater harvest estimate" inputs={[['area', 'Catchment area (m²)', 4000], ['rain', 'Rainfall (mm)', 800], ['coef', 'Runoff coefficient (0–1)', 0.3]]}
    note="Roof about 0.8; bare compacted ground 0.4–0.6; cultivated land 0.2–0.4."
    run={({ area, rain, coef }) => { const l = area * rain * Math.min(coef, 1); return [['Harvestable water', `${r(l, 0)} litres`], ['Pond volume', `${r(l / 1000, 0)} m³`]]; }} />,
  solar: () => <Calc title="Solar pump size estimate" inputs={[['water', 'Water needed per day (m³)', 100], ['head', 'Total head (m)', 30], ['hours', 'Sunshine pumping hours', 6], ['eff', 'Pump set efficiency %', 45]]}
    note="Rough guide only. A supplier must survey your water source."
    run={({ water, head, hours, eff }) => { const kw = hours && eff ? (water * head * 9.81) / (3600 * hours * (eff / 100)) : NaN; return [['Pump power', `${r(kw, 2)} kW (${r(kw / 0.746)} HP)`], ['Panel capacity', `about ${r(kw * 1.4, 1)} kWp`]]; }} />,
};

function HarvestDate() {
  const [crop, setCrop] = useState(Object.keys(DAYS)[0]);
  return (
    <div className="space-y-3">
      <label className="card block"><span className="label">Crop (sets a typical duration)</span><select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>{Object.keys(DAYS).map((c) => <option key={c}>{c}</option>)}</select></label>
      <Calc key={crop} title="Harvest date estimate" inputs={[['date', 'Sowing date', new Date().toLocaleDateString('en-CA')], ['days', 'Duration (days)', DAYS[crop]]]}
        note="Duration varies with variety and weather."
        run={({ days }, raw) => [['Expected harvest', raw.date ? day(new Date(new Date(raw.date).getTime() + days * 86400000).toISOString()) : '—']]} />
    </div>
  );
}

