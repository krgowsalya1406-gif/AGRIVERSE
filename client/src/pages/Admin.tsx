import { useState } from 'react';
import { ShieldCheck, Download } from 'lucide-react';
import { api, day, inr, today } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { Page, Form, State, Empty } from '../components/ui';

const TABS = ['analytics', 'users', 'products', 'orders', 'listings', 'posts', 'messages', 'schemes'];

function Analytics() {
  const { data, error, loading } = useLoad<any>('/admin/analytics');
  if (!data) return <State loading={loading} error={error} />;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(data.counts).map(([k, v]) => <div key={k} className="card"><p className="text-sm capitalize text-stone-500">{k}</p><p className="text-3xl font-bold">{v as number}</p></div>)}</div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="card"><h3 className="font-semibold">Users by role</h3>{data.roles.map((r: any) => <p key={r.role} className="flex justify-between capitalize"><span>{r.role}</span><b>{r.n}</b></p>)}</div>
        <div className="card"><h3 className="font-semibold">Orders</h3>{data.sales.length ? data.sales.map((r: any) => <p key={r.status} className="flex justify-between capitalize"><span>{r.status} ({r.n})</span><b>{inr(r.total)}</b></p>) : <p className="text-stone-500">None yet</p>}</div>
        <div className="card"><h3 className="font-semibold">Top districts</h3>{data.byDistrict.map((r: any) => <p key={r.district} className="flex justify-between"><span>{r.district}</span><b>{r.n}</b></p>)}</div>
      </div>
    </>
  );
}

function Table({ name }: { name: string }) {
  const { data, error, loading, reload } = useLoad<any[]>(`/admin/list/${name}`);
  const [err, setErr] = useState('');
  const patch = (url: string, body: unknown) => { setErr(''); api(url, 'PATCH', body).then(reload).catch((e) => setErr(e.message)); };
  const actions = (r: any) => {
    const b = (label: string, fn: () => void) => <button key={label} className="btn-light btn-sm whitespace-nowrap" onClick={fn}>{label}</button>;
    if (name === 'users') return [
      b(r.active ? 'Disable' : 'Enable', () => patch(`/admin/users/${r.id}`, { active: !r.active })),
      b(r.expert ? 'Remove expert' : 'Make expert', () => patch(`/admin/users/${r.id}`, { expert: !r.expert })),
      r.role !== 'admin' && b('Make admin', () => confirm(`Give ${r.name} full admin access?`) && patch(`/admin/users/${r.id}`, { role: 'admin' })),
    ];
    if (name === 'products' && r.status !== 'removed') return b(r.status === 'active' ? 'Hide' : 'Show', () => patch(`/admin/products/${r.id}`, { status: r.status === 'active' ? 'hidden' : 'active' }));
    if (name === 'listings') return b(r.active ? 'Hide' : 'Show', () => patch(`/admin/listings/${r.id}`, { active: !r.active }));
    if (name === 'posts') return b('Delete', () => confirm('Delete this post?') && api(`/posts/${r.id}`, 'DELETE').then(reload));
    return null;
  };
  const cols = data?.[0] ? Object.keys(data[0]) : [];
  return (
    <div className="card space-y-3">
      <a className="btn-light btn-sm" href={`/api/admin/report/${name}`} download><Download size={16} aria-hidden />Download CSV report</a>
      <State loading={loading} error={error || err} />
      {data?.length === 0 && <Empty>No {name} yet.</Empty>}
      {cols.length > 0 && (
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead><tr className="border-b text-stone-500">{cols.map((c) => <th key={c} className="p-2">{c.replace('_', ' ')}</th>)}<th /></tr></thead>
          <tbody>{data!.map((r) => <tr key={r.id} className="border-b border-stone-100">{cols.map((c) => <td key={c} className="max-w-xs truncate p-2">{c === 'created_at' ? day(r[c]) : String(r[c] ?? '—')}</td>)}<td className="flex gap-1 p-1">{actions(r)}</td></tr>)}</tbody>
        </table></div>
      )}
    </div>
  );
}

function SchemeAdmin() {
  const { data, error, loading, reload } = useLoad<any[]>('/schemes');
  const [s, setS] = useState<any>(null);
  return (
    <>
      <div className="card"><h3 className="mb-3 font-semibold">{s ? `Edit ${s.name}` : 'Add a scheme'}</h3>
        <Form key={s?.slug ?? 'new'} submit="Save scheme" fields={[
          { name: 'slug', label: 'Short ID (lowercase-with-dashes)', required: true, value: s?.slug }, { name: 'name', label: 'Name', required: true, value: s?.name },
          { name: 'category', label: 'Category', options: ['scheme', 'subsidy', 'loan', 'insurance', 'registration', 'office'], value: s?.category },
          { name: 'verified_on', label: 'Verified on', type: 'date', required: true, value: today() },
          { name: 'url', label: 'Official https:// link', type: 'url', required: true, value: s?.url, wide: true },
          { name: 'summary', label: 'Summary', type: 'textarea', required: true, value: s?.summary },
          { name: 'eligibility', label: 'Eligibility', type: 'textarea', value: s?.eligibility ?? '' }, { name: 'documents', label: 'Documents', type: 'textarea', value: s?.documents ?? '' },
        ]} onSubmit={async (v) => { await api('/admin/schemes', 'POST', v); setS(null); reload(); }} /></div>
      <State loading={loading} error={error} />
      {data?.map((x) => <div key={x.id} className="card flex items-center justify-between gap-2"><div><b>{x.name}</b><p className="text-xs text-stone-500">Verified {day(x.verified_on)}</p></div>
        <div className="flex gap-2"><button className="btn-light btn-sm" onClick={() => { setS(x); scrollTo(0, 0); }}>Edit</button><button className="btn-light btn-sm" onClick={() => confirm(`Delete ${x.name}?`) && api(`/admin/schemes/${x.id}`, 'DELETE').then(reload)}>Delete</button></div></div>)}
    </>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('analytics');
  return (
    <Page title="Admin dashboard" icon={ShieldCheck} sub="Manage accounts, marketplace, services, community and scheme information.">
      <div className="seg">{TABS.map((x) => <button key={x} onClick={() => setTab(x)} className={`shrink-0 capitalize ${tab === x ? 'btn btn-sm' : 'btn-light btn-sm'}`}>{x}</button>)}</div>
      {tab === 'analytics' ? <Analytics /> : tab === 'schemes' ? <SchemeAdmin /> : <Table key={tab} name={tab} />}
    </Page>
  );
}
