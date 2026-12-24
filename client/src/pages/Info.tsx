// Weather, market prices, expenses and government schemes.
import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { api, inr, day, today } from '../lib/api';
import { useApp } from '../lib/app';
import { useLoad } from '../lib/useLoad';
import { Form, State, Empty, NeedSignIn, Note } from '../components/ui';

export function Weather() {
  const { user } = useApp();
  const [query, setQuery] = useState(user?.district ? `place=${encodeURIComponent(user.district)}` : '');
  const [geoErr, setGeoErr] = useState('');
  const { data, error, loading } = useLoad<any>(query ? `/weather?${query}` : null);
  return (
    <section className="space-y-4">
      <div className="card flex flex-wrap gap-2">
        <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('place')).trim(); if (v) setQuery(`place=${encodeURIComponent(v)}`); }}>
          <input name="place" className="input" placeholder="Town or district" aria-label="Town or district" defaultValue={user?.district} />
          <button className="btn">Show</button>
        </form>
        <button className="btn-light" onClick={() => navigator.geolocation?.getCurrentPosition((p) => setQuery(`lat=${p.coords.latitude}&lon=${p.coords.longitude}`), () => setGeoErr('Location permission denied.'))}><LocateFixed size={18} aria-hidden />My location</button>
      </div>
      {geoErr && <Note tone="warn">{geoErr}</Note>}
      <State loading={loading} error={error} />
      {data && (
        <>
          <div className="card"><h3 className="text-lg font-semibold">{data.name}</h3>
            <p className="text-4xl font-bold text-leaf-900">{data.current.temperature_2m ?? '—'}°C</p>
            <p className="text-stone-600">Humidity {data.current.relative_humidity_2m ?? '—'}% · Wind {data.current.wind_speed_10m ?? '—'} km/h</p></div>
          {data.alerts.map((a: any) => <Note key={a.day + a.text} tone="warn"><b>{day(a.day)}:</b> {a.text}</Note>)}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {data.daily.time.map((d: string, i: number) => (
              <div key={d} className="card !p-3 text-center text-sm"><b>{new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}</b>
                <div className="text-lg">{Math.round(data.daily.temperature_2m_max[i])}° / {Math.round(data.daily.temperature_2m_min[i])}°</div>
                <div className="text-sky-700">{data.daily.precipitation_sum[i]} mm · {data.daily.precipitation_probability_max?.[i] ?? '—'}%</div></div>
            ))}
          </div>
          <p className="text-xs text-stone-500">Forecast: {data.source}. Warnings here are derived from the forecast and are not official. Check <a className="underline" href="https://mausam.imd.gov.in/" target="_blank" rel="noreferrer">IMD</a> for official alerts.</p>
        </>
      )}
    </section>
  );
}

export function Prices() {
  const { status } = useApp();
  const [query, setQuery] = useState('');
  const { data, error, loading } = useLoad<any>(status?.prices ? `/prices?${query}` : null);
  if (status && !status.prices) return <Note tone="warn">Live mandi prices are not connected yet. The administrator needs to add a free data.gov.in API key. Meanwhile see <a className="underline" href="https://agmarknet.gov.in/" target="_blank" rel="noreferrer">AGMARKNET</a> or <a className="underline" href="https://www.enam.gov.in/" target="_blank" rel="noreferrer">e-NAM</a>.</Note>;
  return (
    <section className="card space-y-4">
      <form className="grid gap-2 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); setQuery(new URLSearchParams([...new FormData(e.currentTarget)].filter(([, v]) => v) as [string, string][]).toString()); }}>
        <input className="input" name="commodity" placeholder="Commodity (e.g. Tomato)" aria-label="Commodity" />
        <input className="input" name="state" placeholder="State" aria-label="State" />
        <input className="input" name="district" placeholder="District" aria-label="District" />
        <button className="btn">Search</button>
      </form>
      <State loading={loading} error={error} />
      {data?.records.length === 0 && <Empty>No prices reported for that search today.</Empty>}
      {data?.records.length > 0 && (
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead><tr className="border-b text-stone-500">{['Commodity', 'Market', 'District', 'Date', 'Min', 'Max', 'Modal ₹/quintal'].map((x) => <th key={x} className="p-2">{x}</th>)}</tr></thead>
          <tbody>{data.records.map((r: any, i: number) => <tr key={i} className="border-b border-stone-100"><td className="p-2 font-medium">{r.commodity}</td><td className="p-2">{r.market}</td><td className="p-2">{r.district}</td><td className="p-2">{r.arrival_date}</td><td className="p-2">{r.min_price}</td><td className="p-2">{r.max_price}</td><td className="p-2 font-bold">{r.modal_price}</td></tr>)}</tbody>
        </table><p className="mt-2 text-xs text-stone-500">Source: {data.source}</p></div>
      )}
    </section>
  );
}

export function Money() {
  const { user } = useApp();
  const list = useLoad<any[]>(user ? '/expenses' : null);
  const sum = useLoad<any>(user ? '/summary' : null);
  if (!user) return <NeedSignIn what="track your farm money" />;
  const reload = () => { list.reload(); sum.reload(); };
  return (
    <section className="space-y-4">
      {sum.data && (
        <div className="grid gap-3 sm:grid-cols-4">
          {[['Expenses', sum.data.expenses], ['Income received', sum.data.income], ['Sales awaiting payment', sum.data.salesPending], ['Net profit', sum.data.profit]].map(([l, v]) => (
            <div key={l as string} className="card"><p className="text-sm text-stone-500">{l}</p><p className={`text-2xl font-bold ${(v as number) < 0 ? 'text-red-700' : 'text-leaf-900'}`}>{inr(v as number)}</p></div>
          ))}
        </div>
      )}
      {sum.data?.byCategory.length > 0 && (
        <div className="card space-y-2"><h3 className="font-semibold">Spending by category</h3>
          {sum.data.byCategory.map((c: any) => (
            <div key={c.category}><div className="flex justify-between text-sm"><span>{c.category}</span><b>{inr(c.total)}</b></div>
              <div className="h-2 rounded-full bg-stone-100"><div className="h-2 rounded-full bg-leaf-600" style={{ width: `${(c.total / sum.data.byCategory[0].total) * 100}%` }} /></div></div>
          ))}</div>
      )}
      <div className="card space-y-4">
        <h3 className="text-lg font-semibold">Add an entry</h3>
        <Form submit="Add" fields={[
          { name: 'kind', label: 'Type', options: [['expense', 'Expense'], ['income', 'Other income (outside this marketplace)']] },
          { name: 'category', label: 'Category', options: ['Seeds', 'Fertiliser', 'Pesticide', 'Labour', 'Machinery', 'Water & power', 'Transport', 'Feed', 'Milk sales', 'Crop sales', 'Other'] },
          { name: 'amount', label: 'Amount (₹)', type: 'number', required: true },
          { name: 'spent_on', label: 'Date', type: 'date', required: true, value: today() },
          { name: 'note', label: 'Note', wide: true },
        ]} onSubmit={async (v) => { await api('/expenses', 'POST', v); reload(); }} />
        <State loading={list.loading} error={list.error} />
        {list.data?.length === 0 && <Empty>No entries yet.</Empty>}
        <ul className="divide-y divide-stone-100">{list.data?.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-3 py-2">
            <div><b>{e.category}</b><div className="text-sm text-stone-500">{day(e.spent_on)}{e.note && ` · ${e.note}`}</div></div>
            <div className="flex items-center gap-3"><b className={e.kind === 'income' ? 'text-leaf-700' : 'text-red-700'}>{e.kind === 'income' ? '+' : '−'}{inr(e.amount)}</b>
              <button className="btn-light btn-sm" onClick={() => confirm('Delete this entry?') && api(`/expenses/${e.id}`, 'DELETE').then(reload)}>Delete</button></div>
          </li>
        ))}</ul>
      </div>
    </section>
  );
}

export function SchemeCards({ slugs, category }: { slugs?: string[]; category?: string }) {
  const { data, error, loading } = useLoad<any[]>('/schemes');
  const list = data?.filter((s) => (!slugs || slugs.includes(s.slug)) && (!category || s.category === category));
  return (
    <>
      <State loading={loading} error={error} />
      <div className="grid gap-3 md:grid-cols-2">
        {list?.map((s) => (
          <article key={s.slug} className="card">
            <span className="badge">{s.category}</span>
            <h3 className="mt-2 text-lg font-semibold">{s.name}</h3>
            <p className="mt-1">{s.summary}</p>
            {s.eligibility && <p className="mt-2 text-sm"><b>Who:</b> {s.eligibility}</p>}
            {s.documents && <p className="text-sm"><b>Documents:</b> {s.documents}</p>}
            <a href={s.url} target="_blank" rel="noreferrer" className="btn-light btn-sm mt-3">Official website ↗</a>
            <p className="mt-2 text-xs text-stone-500">Last reviewed {day(s.verified_on)}. Rules change — confirm on the official site.</p>
          </article>
        ))}
      </div>
    </>
  );
}

export function Schemes() {
  const [cat, setCat] = useState('');
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {['', 'scheme', 'subsidy', 'loan', 'insurance', 'registration', 'office'].map((c) => <button key={c} onClick={() => setCat(c)} className={`capitalize ${cat === c ? 'btn btn-sm' : 'btn-light btn-sm'}`}>{c || 'All'}</button>)}
      </div>
      <SchemeCards category={cat || undefined} />
    </section>
  );
}
