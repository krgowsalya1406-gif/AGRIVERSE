import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../lib/api';
import { useApp } from '../lib/app';
import { useLoad } from '../lib/useLoad';
import { MODULES } from '../data/modules';
import { PHOTOS, type PhotoKey } from '../data/photos';
import { Form, Photo } from '../components/ui';
import { ProductCard } from './Market';
import { AI_TOOLS } from './AI';

const Section = ({ id, title, sub, children, className = '' }: { id?: string; title: string; sub?: string; children: React.ReactNode; className?: string }) => (
  <section id={id} className={`scroll-mt-20 py-16 ${className}`}><div className="mx-auto max-w-6xl px-4">
    <h2 className="text-center text-3xl font-bold text-leaf-900 sm:text-4xl">{title}</h2>
    {sub && <p className="mx-auto mt-2 max-w-2xl text-center text-stone-600">{sub}</p>}
    <div className="mt-10">{children}</div>
  </div></section>
);

const SERVICES: [PhotoKey, string, string, string][] = [
  ['plough', 'Prepare & sow', 'Field mapping, soil health, seed and crop planning.', '/m/land'],
  ['planting', 'Grow & protect', 'Irrigation, fertiliser, weather, pest and disease help.', '/m/cultivation'],
  ['harvest', 'Harvest & store', 'Machinery, labour, grading, storage and transport.', '/m/harvest'],
  ['field', 'Sell & manage money', 'Marketplace, auctions, payments, expenses and profit.', '/market'],
];

export default function Home() {
  const { t } = useApp();
  const stats = useLoad<any>('/stats');
  const products = useLoad<any[]>('/products');
  const stories = useLoad<any[]>('/posts?type=story');
  const { hash } = useLocation();
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }); }, [hash]);

  return (
    <>
      <div className="relative isolate flex min-h-[34rem] items-center bg-leaf-900">
        <Photo name="hero" eager className="absolute inset-0 -z-10 h-full w-full" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-leaf-900/90 via-leaf-900/60 to-transparent" />
        <div className="mx-auto w-full max-w-6xl px-4 py-20 text-white">
          <p className="mb-4 inline-block rounded-full bg-white/15 px-4 py-1 text-sm font-semibold backdrop-blur">{t('tagline')}</p>
          <h1 className="max-w-2xl text-4xl leading-tight font-bold sm:text-6xl">{t('hero')}</h1>
          <p className="mt-4 max-w-xl text-lg text-leaf-100">{t('subtitle')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/modules" className="btn !bg-sun !text-leaf-900">{t('explore')}</Link>
            <Link to="/signup?role=farmer" className="btn-light">{t('join')}</Link>
          </div>
        </div>
      </div>

      <div className="bg-leaf-800 py-8 text-white">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 text-center md:grid-cols-4">
          {[['9.44 crore+', 'farmers assisted under PM-KISAN', 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/jun/doc2026620898101.pdf'],
            ['26.09 crore', 'Soil Health Cards issued (July 2026)', 'https://www.pib.gov.in/FactsheetDetails.aspx?id=150838'],
            [String(MODULES.length), 'farming modules on AGRIVERSE', ''],
            [stats.data ? String(stats.data.farmers) : '…', 'farmers registered on this platform', '']].map(([v, l, url]) => (
            <div key={l}><p className="text-3xl font-bold text-sun">{v}</p><p className="text-sm text-leaf-100">{l}</p>{url && <a href={url} target="_blank" rel="noreferrer" className="text-xs underline opacity-70">Source: PIB</a>}</div>
          ))}
        </div>
      </div>

      <Section id="about" title="From soil to sale, in one place" sub="AGRIVERSE follows the farmer through the whole season: land preparation, seed, cultivation, harvest, storage, selling, getting paid and knowing what you earned. It works in Tamil, English and Hindi, on a basic phone browser, with a low-data mode.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[['📱', 'Simple on any phone', 'Large buttons, plain words and low-data mode.'], ['🤝', 'Sell without middlemen', 'List produce, take orders and auction lots directly.'], ['📒', 'Know your profit', 'Every expense and sale in one ledger.'], ['🏛️', 'Claim what is yours', 'Schemes, insurance and loans with official links.']].map(([i, h, p]) => (
            <div key={h} className="card card-hover"><div className="text-3xl">{i}</div><h3 className="mt-2 font-semibold">{h}</h3><p className="text-sm text-stone-600">{p}</p></div>
          ))}
        </div>
      </Section>

      <Section id="services" title={t('services')} sub="Main farming services" className="bg-white">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map(([img, h, p, to]) => (
            <Link key={h} to={to} className="card card-hover overflow-hidden !p-0"><Photo name={img} className="h-44 w-full" /><div className="p-4"><h3 className="text-lg font-semibold">{h}</h3><p className="text-sm text-stone-600">{p}</p></div></Link>
          ))}
        </div>
      </Section>

      <Section id="features" title="AI-powered farming" sub="Photograph a sick leaf, ask a question in your language, or plan a season. AI answers appear only when a real AI service is connected, and always with a reminder to confirm important decisions locally.">
        <div className="flex flex-wrap justify-center gap-2">
          {AI_TOOLS.map(([id, icon, name]) => <Link key={id} to={`/ai?tool=${id}`} className="btn-light btn-sm">{icon} {name}</Link>)}
        </div>
      </Section>

      <Section id="market" title="Fresh from farmers" className="bg-white">
        {products.data?.length
          ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{products.data.slice(0, 4).map((p) => <ProductCard key={p.id} p={p} />)}</div>
          : <p className="text-center text-stone-500">{products.loading ? 'Loading…' : 'No produce listed yet. Be the first farmer to sell here.'}</p>}
        <div className="mt-6 text-center"><Link to="/market" className="btn">{t('marketplace')} →</Link></div>
      </Section>

      <Section title="Farmer stories" sub="Real experiences shared by members of this platform.">
        {stories.data?.length
          ? <div className="grid gap-4 md:grid-cols-3">{stories.data.slice(0, 3).map((s) => <figure key={s.id} className="card"><blockquote className="line-clamp-6">{s.body}</blockquote><figcaption className="mt-3 font-semibold text-leaf-800">{s.author}<span className="font-normal text-stone-500"> · {s.district}</span></figcaption></figure>)}</div>
          : <div className="text-center"><p className="text-stone-500">No stories yet. When farmers share theirs, they appear here.</p><Link to="/community" className="btn-light mt-3">Share your story</Link></div>}
      </Section>

      <Section id="contact" title={t('contact')} sub="Questions or feedback? Write to us. For urgent farm advice call the Kisan Call Centre: 1800-180-1551." className="bg-white">
        <div className="card mx-auto max-w-xl">
          <Form submit="Send message" fields={[{ name: 'name', label: 'Name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'message', label: 'Message', type: 'textarea', required: true }]}
            onSubmit={async (v) => { await api('/contact', 'POST', v); return 'Thank you. Your message has been received.'; }} />
        </div>
        <p className="mt-8 text-center text-xs text-stone-400">Photos (Wikimedia Commons): {Object.values(PHOTOS).map((p, i) => <span key={p.page}>{i > 0 && ', '}<a className="underline" href={p.page} target="_blank" rel="noreferrer">{p.author}</a></span>)}</p>
      </Section>
    </>
  );
}
