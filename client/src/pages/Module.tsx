import { Link, Navigate, useParams } from 'react-router-dom';
import { api, day, inr, today } from '../lib/api';
import { useApp } from '../lib/app';
import type { Key } from '../lib/i18n';
import { useLoad } from '../lib/useLoad';
import { MODULES, moduleName, GROUPS, type Module } from '../data/modules';
import { Page, Form, State, Empty, NeedSignIn } from '../components/ui';
import { TOOLS } from '../components/tools';
import { Services } from './Services';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Search, Sparkles, Check, LayoutGrid } from 'lucide-react';
import { MODULE_ICONS } from '../components/icons';
import type { PhotoKey } from '../data/photos';
import { Weather, Prices, Money, Schemes, SchemeCards } from './Info';
import { Auction } from './Market';

function Records({ m }: { m: Module }) {
  const { user, t } = useApp();
  const log = m.log!;
  const { data, error, loading, reload } = useLoad<any[]>(user ? `/records?module=${m.slug}` : null);
  if (!user) return <NeedSignIn what="save your records" />;
  const labels = Object.fromEntries(log.fields.map((f) => [f.name, f.label]));
  const milk = m.slug === 'dairy' && data ? data.reduce((s, x) => ({ l: s.l + Number(x.data.litres || 0), v: s.v + Number(x.data.litres || 0) * Number(x.data.rate || 0) }), { l: 0, v: 0 }) : null;
  return (
    <div className="card space-y-4">
      <h3 className="text-lg font-semibold">{t('records')}</h3>
      {milk && <p className="rounded-xl bg-leaf-50 p-3 font-semibold text-leaf-900">Total: {milk.l.toLocaleString('en-IN')} litres · {inr(milk.v)}</p>}
      <Form submit={t('add')} fields={[
        { name: 'title', label: log.title, required: true },
        ...(log.date ? [{ name: 'due_date', label: log.date, type: 'date', value: today() }] : []),
        ...log.fields.map((f) => ({ ...f, name: `d_${f.name}` })),
      ]} onSubmit={async (v) => {
        const d = Object.fromEntries(Object.entries(v).filter(([k, val]) => k.startsWith('d_') && val !== '').map(([k, val]) => [k.slice(2), val]));
        await api('/records', 'POST', { module: m.slug, title: v.title, due_date: v.due_date, data: d });
        reload();
      }} />
      <State loading={loading} error={error} />
      {data?.length === 0 && <Empty>Nothing recorded yet.</Empty>}
      <ul className="divide-y divide-stone-100">
        {data?.map((x) => (
          <li key={x.id} className="flex items-start gap-3 py-3">
            {log.done && <input type="checkbox" aria-label="Done" className="mt-1 size-5 accent-leaf-700" checked={x.done} onChange={(e) => api(`/records/${x.id}`, 'PATCH', { done: e.target.checked }).then(reload)} />}
            <div className="flex-1">
              <div className={`font-semibold ${x.done ? 'text-stone-400 line-through' : ''}`}>{x.title}</div>
              <div className="text-sm text-stone-600">{x.due_date && `${day(x.due_date)} · `}{Object.entries(x.data).map(([k, v]) => `${labels[k] || k}: ${v}`).join(' · ')}</div>
            </div>
            <button className="btn-light btn-sm" onClick={() => confirm('Delete this record?') && api(`/records/${x.id}`, 'DELETE').then(reload)}>{t('delete')}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ModuleGrid({ items }: { items: Module[] }) {
  const { lang } = useApp();
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((m) => {
        const Icon = MODULE_ICONS[m.slug];
        return (
          <Link key={m.slug} to={m.page?.startsWith('link:') ? m.page.slice(5) : `/m/${m.slug}`} className="card card-hover flex items-start gap-3 !p-4">
            <span className="icon-tile"><Icon size={20} aria-hidden /></span>
            <span><span className="block font-bold text-leaf-900">{moduleName(m, lang)}</span><span className="mt-0.5 block text-sm text-stone-500">{m.blurb}</span></span>
          </Link>
        );
      })}
    </div>
  );
}

export function AllModules() {
  const { t, lang } = useApp();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const match = (m: Module) => `${m.name.join(' ')} ${m.blurb}`.toLowerCase().includes(q.trim().toLowerCase());
  const shown = GROUPS.filter((g) => !group || g === group).map((g) => [g, MODULES.filter((m) => m.group === g && match(m))] as const).filter(([, items]) => items.length);
  return (
    <Page title={t('modules')} sub="Forty tools covering the whole farming cycle." icon={LayoutGrid} photo="rice">
      <div className="space-y-3">
        <label className="relative block max-w-md"><span className="sr-only">Search tools</span><Search size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-stone-400" aria-hidden /><input className="input !pl-11" placeholder="Search tools" value={q} onChange={(e) => setQ(e.target.value)} lang={lang} /></label>
        <div className="seg">{['', ...GROUPS].map((g) => <button key={g} aria-pressed={group === g} onClick={() => setGroup(g)} className={`min-h-9 shrink-0 cursor-pointer rounded-lg px-3.5 text-sm font-semibold ${group === g ? 'bg-leaf-700 text-white' : 'text-stone-600 hover:bg-leaf-50'}`}>{g ? t(g as Key) : 'All'}</button>)}</div>
      </div>
      {shown.map(([g, items]) => <section key={g}><h2 className="mb-3 text-lg font-bold text-leaf-900">{t(g as Key)}</h2><ModuleGrid items={items} /></section>)}
      {!shown.length && <Empty icon={Search}>No tool matches “{q}”. Try “water”, “price” or “loan”.</Empty>}
    </Page>
  );
}

const BANNERS: Record<string, PhotoKey> = { Plan: 'plough', Grow: 'hero', Protect: 'rice', Resources: 'tractor', Harvest: 'harvest', Sell: 'market', Finance: 'rice', Support: 'hero', Allied: 'plough' };

export default function ModulePage() {
  const { slug } = useParams();
  const { lang, t } = useApp();
  const m = MODULES.find((x) => x.slug === slug);
  if (!m) return <Navigate to="/modules" replace />;
  if (m.page?.startsWith('link:')) return <Navigate to={m.page.slice(5)} replace />;
  return (
    <Page key={m.slug} title={moduleName(m, lang)} sub={m.blurb} icon={MODULE_ICONS[m.slug]} photo={BANNERS[m.group]}
      actions={<div className="flex flex-wrap gap-2"><Link className="btn-light btn-sm" to="/modules"><ArrowLeft size={16} aria-hidden />{t('modules')}</Link>{m.ai && <Link className="btn btn-sm !bg-sprout !text-leaf-900" to={`/ai?tool=${m.ai}`}><Sparkles size={16} aria-hidden />Ask AI</Link>}</div>}>
      {m.page === 'weather' && <Weather />}
      {m.page === 'prices' && <Prices />}
      {m.page === 'money' && <Money />}
      {m.page === 'auction' && <Auction />}
      {m.page === 'schemes' && <Schemes />}
      {m.services && <Services category={m.services} />}
      <div className="gap-5 empty:hidden xl:columns-2 [&>*]:mb-5 [&>*]:break-inside-avoid">
        {m.tips && <div className="card"><h2 className="mb-4 text-lg font-bold">{t('guidance')}</h2><ul className="space-y-3">{m.tips.map((x) => <li key={x} className="flex gap-3"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-leaf-100 text-leaf-700"><Check size={13} strokeWidth={3} aria-hidden /></span>{x}</li>)}</ul></div>}
        {m.tools?.map((k) => <div key={k}>{TOOLS[k]()}</div>)}
        {m.log && <Records m={m} />}
      </div>
      {m.scheme && <section><h2 className="mb-3 text-xl font-bold">{t('schemes')}</h2><SchemeCards slugs={m.scheme} /></section>}
      {m.links && <div className="flex flex-wrap gap-2">{m.links.map(([l, to]) => <Link key={to} to={to} className="btn-light">{l}<ArrowRight size={16} aria-hidden /></Link>)}</div>}
    </Page>
  );
}
