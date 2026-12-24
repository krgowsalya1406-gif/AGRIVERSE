import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, CloudSun, IndianRupee, Store, Building2, Smartphone, Handshake, NotebookPen, Languages, Phone, ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/app';
import { useLoad } from '../lib/useLoad';
import { MODULES, moduleName } from '../data/modules';
import { PHOTOS, type PhotoKey } from '../data/photos';
import { Form, Photo } from '../components/ui';
import { AI_ICONS, MODULE_ICONS } from '../components/icons';
import { ProductCard } from './Market';
import { AI_TOOLS } from './AI';

const Section = ({ id, title, sub, children, className = '' }: { id?: string; title: string; sub?: string; children: ReactNode; className?: string }) => (
  <section id={id} className={`scroll-mt-16 py-16 sm:py-24 ${className}`}><div className="wrap">
    <h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">{title}</h2>
    {sub && <p className="mt-3 max-w-2xl text-lg opacity-80">{sub}</p>}
    <div className="mt-10">{children}</div>
  </div></section>
);

// The farming season in order. Choosing a stage shows the tools for that part of the year.
const STAGES = [
  ['Plan', 'plough', 'Get the land and the plan ready', 'Map your field, read your soil report and choose seed before the first furrow.'],
  ['Grow', 'hero', 'Look after the standing crop', 'Schedule water and fertiliser, watch the weather and record every field visit.'],
  ['Protect', 'tractor', 'Catch trouble early', 'Check pests, disease and weeds, and report damage in time to claim insurance.'],
  ['Harvest', 'harvest', 'Bring the crop in safely', 'Plan the harvest date, grade each lot, and find storage and packing.'],
  ['Sell', 'market', 'Get a fair price', 'List produce, run an auction, compare mandi rates and arrange transport.'],
  ['Finance', 'rice', 'Know what the season earned', 'Keep accounts, work out profit, and look up loans and crop insurance.'],
] as const;

function Season() {
  const { t, lang } = useApp();
  const [i, setI] = useState(0);
  const [stage, photo, title, text] = STAGES[i];
  const key: PhotoKey = photo;
  return (
    <>
      <div className="seg" role="tablist" aria-label="Season stages">
        {STAGES.map(([s], n) => (
          <button key={s} role="tab" aria-selected={n === i} onClick={() => setI(n)} className={`flex min-h-12 min-w-28 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-sm font-bold ${n === i ? 'bg-leaf-700 text-white' : 'text-stone-600 hover:bg-leaf-50'}`}>
            <span className={`grid size-6 place-items-center rounded-full text-xs ${n === i ? 'bg-sprout text-leaf-900' : 'bg-stone-100'}`}>{n + 1}</span>{t(s)}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-5 grid overflow-hidden rounded-3xl border border-stone-200 bg-white lg:grid-cols-2">
        <div className="relative min-h-72 bg-leaf-800"><Photo name={key} className="absolute inset-0 h-full w-full" /></div>
        <div className="p-6 sm:p-9">
          <h3 className="text-2xl font-bold text-leaf-900">{title}</h3>
          <p className="mt-2 text-stone-600">{text}</p>
          <ul className="mt-6 grid gap-2 sm:grid-cols-2">
            {MODULES.filter((m) => m.group === stage).map((m) => {
              const Icon = MODULE_ICONS[m.slug];
              return <li key={m.slug}><Link to={`/m/${m.slug}`} className="flex min-h-12 items-center gap-3 rounded-xl border border-stone-200 px-3 text-sm font-semibold hover:border-leaf-500 hover:bg-leaf-50"><Icon size={18} className="shrink-0 text-leaf-700" aria-hidden />{moduleName(m, lang)}</Link></li>;
            })}
          </ul>
          <Link to="/modules" className="mt-6 inline-flex items-center gap-1 font-bold text-leaf-700 hover:underline">See all {MODULES.length} tools<ArrowRight size={16} aria-hidden /></Link>
        </div>
      </div>
    </>
  );
}

const QUICK = [
  ['/m/weather', CloudSun, 'Check the weather', '7-day forecast and warnings'],
  ['/m/prices', IndianRupee, 'Market prices', 'Mandi rates for your crop'],
  ['/market', Store, 'Buy and sell', 'Produce direct from farmers'],
  ['/m/schemes', Building2, 'Government help', 'Schemes, insurance and loans'],
] as const;

// Cards floating at different depths; the scene tilts towards the finger or mouse.
function Scene3D() {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  return (
    <div className="scene3d" onPointerLeave={() => setTilt({ x: 0, y: 0 })} onPointerMove={(e) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const r = e.currentTarget.getBoundingClientRect();
      setTilt({ x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 });
    }}>
      <div className="stage3d" style={{ transform: `rotateX(${8 - tilt.y * 20}deg) rotateY(${-14 + tilt.x * 28}deg)` }}>
        {QUICK.map(([to, Icon, title, text], n) => (
          <div key={to} className="float3d" style={{ animationDelay: `${n * -1.4}s` }}>
            <Link to={to} className="card3d" style={{ transform: `translateZ(${n % 3 ? 28 : 64}px)` }}>
              <Icon size={28} className="text-sprout" aria-hidden />
              <span className="mt-3 block font-bold">{title}</span>
              <span className="mt-1 block text-xs text-leaf-100">{text}</span>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const { t } = useApp();
  const stats = useLoad<any>('/stats');
  const products = useLoad<any[]>('/products');
  const stories = useLoad<any[]>('/posts?type=story');
  const { hash } = useLocation();
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }); }, [hash]);

  return (
    <>
      <div className="relative isolate overflow-hidden bg-leaf-900 text-white">
        <Photo name="hero" eager className="absolute inset-0 -z-20 h-full w-full" />
        <div className="absolute inset-0 -z-10 bg-leaf-900/70 sm:bg-transparent sm:bg-gradient-to-r sm:from-leaf-900/95 sm:via-leaf-900/70 sm:to-leaf-900/10" />
        <div className="wrap grid items-center gap-10 pt-16 pb-28 sm:pt-28 sm:pb-40 lg:grid-cols-[1.2fr_1fr]">
          <div>
          <p className="mb-5 border-l-4 border-sprout pl-3 font-semibold text-sprout">{t('tagline')}</p>
          <h1 className="max-w-3xl text-4xl leading-[1.08] font-bold sm:text-6xl">{t('hero')}</h1>
          <p className="mt-5 max-w-xl text-lg text-leaf-100 sm:text-xl">{t('subtitle')}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/modules" className="btn !min-h-12 !bg-sprout !px-7 !text-leaf-900 hover:!bg-white">{t('explore')}<ArrowRight size={18} aria-hidden /></Link>
            <Link to="/signup?role=farmer" className="btn-light !min-h-12 !border-white/50 !bg-white/10 !px-7 !text-white backdrop-blur hover:!bg-white/25">{t('join')}</Link>
          </div>
          </div>
          <Scene3D />
        </div>
      </div>

      <div className="wrap relative z-10 -mt-16 sm:-mt-20">
        <div className="grid gap-px overflow-hidden rounded-3xl border border-stone-200 bg-stone-200 shadow-lift sm:grid-cols-2 lg:grid-cols-4">
          {QUICK.map(([to, Icon, h, p]) => (
            <Link key={to} to={to} className="group flex items-center gap-4 bg-white p-5 hover:bg-leaf-50">
              <span className="icon-tile"><Icon size={22} aria-hidden /></span>
              <span className="min-w-0 flex-1"><b className="block text-leaf-900">{h}</b><span className="text-sm text-stone-500">{p}</span></span>
              <ChevronRight size={18} className="text-stone-400 group-hover:text-leaf-700" aria-hidden />
            </Link>
          ))}
        </div>
      </div>

      <Section id="services" title="One season, start to finish" sub="Pick the stage you are in and open the right tool.">
        <Season />
      </Section>

      <Section id="about" title="From soil to sale, in one place" sub="AGRIVERSE follows the farmer through the whole season, in Tamil, English and Hindi, on an ordinary phone browser." className="bg-white text-leaf-900">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="grid grid-cols-5 gap-3">
            <Photo name="rice" className="col-span-3 h-80 w-full rounded-3xl" />
            <Photo name="plough" className="col-span-2 mt-10 h-80 w-full rounded-3xl" />
          </div>
          <ul className="space-y-6">
            {([[Smartphone, 'Works on any phone', 'Large buttons, plain words and a low-data mode for weak networks.'], [Handshake, 'Sell without middlemen', 'List produce, take orders and auction lots directly to buyers.'], [NotebookPen, 'Know your profit', 'Every expense and sale sits in one ledger for the season.'], [Languages, 'Speak your language', 'Switch languages at any time, and use voice where your browser supports it.']] as const).map(([Icon, h, p]) => (
              <li key={h} className="flex gap-4"><span className="icon-tile"><Icon size={20} aria-hidden /></span><div><h3 className="text-lg font-bold">{h}</h3><p className="text-stone-600">{p}</p></div></li>
            ))}
          </ul>
        </div>
      </Section>

      <Section id="features" title="AI-powered farming" sub="Photograph a sick leaf, ask a question in your language, or plan a season. Answers appear only when a real AI service is connected. Confirm important decisions locally." className="bg-leaf-900 text-white">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {AI_TOOLS.map(([id, , name]) => { const Icon = AI_ICONS[id]; return <Link key={id} to={`/ai?tool=${id}`} className="flex min-h-20 flex-col justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 p-4 text-sm font-semibold hover:border-sprout hover:bg-white/10 sm:flex-row sm:items-center sm:justify-start sm:gap-3"><Icon size={22} className="shrink-0 text-sprout" aria-hidden />{name}</Link>; })}
        </div>
      </Section>

      <Section id="market" title="Fresh from farmers" sub="Produce listed by farmers on AGRIVERSE.">
        {products.data?.length
          ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{products.data.slice(0, 4).map((p) => <ProductCard key={p.id} p={p} />)}</div>
          : <p className="text-stone-500">{products.loading ? 'Loading…' : 'No produce listed yet. Be the first farmer to sell here.'}</p>}
        <Link to="/market" className="btn mt-8">{t('marketplace')}<ArrowRight size={18} aria-hidden /></Link>
      </Section>

      <div className="bg-leaf-100">
        <div className="wrap grid grid-cols-2 gap-8 py-12 md:grid-cols-4">
          {[['9.44 crore+', 'farmers assisted under PM-KISAN', 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/jun/doc2026620898101.pdf'],
            ['26.09 crore', 'Soil Health Cards issued (July 2026)', 'https://www.pib.gov.in/FactsheetDetails.aspx?id=150838'],
            [String(MODULES.length), 'farming tools on AGRIVERSE', ''],
            [stats.data ? String(stats.data.farmers) : '…', 'farmers registered on this platform', '']].map(([v, l, url]) => (
            <div key={l}><p className="font-display text-3xl font-bold text-leaf-800 sm:text-4xl">{v}</p><p className="mt-1 text-sm text-stone-600">{l}</p>{url && <a href={url} target="_blank" rel="noreferrer" className="text-xs text-stone-500 underline">Source: PIB</a>}</div>
          ))}
        </div>
      </div>

      <Section title="Farmer stories" sub="Real experiences shared by members of this platform." className="bg-white text-leaf-900">
        {stories.data?.length
          ? <div className="grid gap-4 md:grid-cols-3">{stories.data.slice(0, 3).map((s) => <figure key={s.id} className="card text-stone-700"><blockquote className="line-clamp-6">{s.body}</blockquote><figcaption className="mt-4 font-semibold text-leaf-800">{s.author}<span className="block text-sm font-normal text-stone-500">{s.district}</span></figcaption></figure>)}</div>
          : <div className="flex flex-wrap items-center gap-4"><p className="text-stone-500">No stories yet. When farmers share theirs, they appear here.</p><Link to="/community" className="btn-light">Share your story</Link></div>}
      </Section>

      <section id="contact" className="scroll-mt-16 py-16 sm:py-24"><div className="wrap grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="text-3xl font-bold text-leaf-900 sm:text-4xl">{t('contact')}</h2>
          <p className="mt-3 max-w-md text-lg text-stone-600">Questions or feedback? Write to us. For urgent farm advice, call the Kisan Call Centre.</p>
          <a href="tel:18001801551" className="btn mt-5"><Phone size={18} aria-hidden />1800-180-1551</a>
          <p className="mt-10 max-w-md text-xs text-stone-500">Photos from Wikimedia Commons (CC BY / CC BY-SA), cropped: {Object.values(PHOTOS).map((p, i) => <span key={p.page}>{i > 0 && ', '}<a className="underline" href={p.page} target="_blank" rel="noreferrer">{p.author}</a></span>)}</p>
        </div>
        <div className="card shadow-lift">
          <Form submit="Send message" fields={[{ name: 'name', label: 'Name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'message', label: 'Message', type: 'textarea', required: true }]}
            onSubmit={async (v) => { await api('/contact', 'POST', v); return 'Thank you. Your message has been received.'; }} />
        </div>
      </div></section>
    </>
  );
}
