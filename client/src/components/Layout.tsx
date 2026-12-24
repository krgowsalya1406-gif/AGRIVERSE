import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LayoutGrid, Sparkles, Store, ReceiptText, CalendarCheck, Users, Building2, UserRound, ShieldCheck, Mic, Menu, X, LogOut, Sprout, ImageOff, Phone, type LucideIcon } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/app';
import { LANGS, type Lang, type Key } from '../lib/i18n';
import { canListen, listen, routeFor } from '../lib/voice';

const Brand = ({ light }: { light?: boolean }) => (
  <Link to="/" className={`flex items-center gap-2 font-display text-xl font-bold ${light ? 'text-white' : 'text-leaf-900'}`}>
    <span className="grid size-9 place-items-center rounded-xl bg-leaf-700 text-sprout"><Sprout size={20} aria-hidden /></span>AGRIVERSE
  </Link>
);

type Item = [to: string, key: Key, icon: LucideIcon];

export default function Layout() {
  const { user, setUser, t, lang, setLang, lowData, setLowData } = useApp();
  const [open, setOpen] = useState(false);
  const [voice, setVoice] = useState('');
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => { setOpen(false); if (!loc.hash) window.scrollTo(0, 0); }, [loc.pathname, loc.hash]);

  // Signed-in work screens get an app layout (sidebar + phone tab bar); public pages get the website navigation.
  const app = Boolean(user) && !['/', '/privacy'].includes(loc.pathname);
  const appItems: Item[] = [['/dashboard', 'dashboard', LayoutDashboard], ['/modules', 'modules', LayoutGrid], ['/ai', 'ai', Sparkles], ['/market', 'marketplace', Store],
    ['/orders', 'orders', ReceiptText], ['/bookings', 'bookings', CalendarCheck], ['/community', 'community', Users], ['/m/schemes', 'schemes', Building2], ['/profile', 'profile', UserRound],
    ...(user?.role === 'admin' ? [['/admin', 'admin', ShieldCheck] as Item] : [])];
  const siteLinks: [string, Key][] = user
    ? [['/', 'home'], ['/dashboard', 'dashboard'], ['/modules', 'modules'], ['/market', 'marketplace'], ['/community', 'community']]
    : [['/', 'home'], ['/#about', 'about'], ['/#services', 'services'], ['/#features', 'features'], ['/market', 'marketplace'], ['/#contact', 'contact']];

  const speakNav = () => {
    setVoice('Listening…');
    listen(lang, (text) => { const to = routeFor(text); if (to) nav(to); setVoice(to ? '' : `Heard “${text}”. Try “weather”, “prices” or “market”.`); },
      (err) => setVoice((v) => err || (v === 'Listening…' ? '' : v)));
  };
  const signOut = () => api('/auth/logout', 'POST', {}).then(() => { setUser(null); nav('/'); });

  const mic = canListen() && <button onClick={speakNav} className="icon-btn" aria-label={t('voice')} title={t('voice')}><Mic size={18} aria-hidden /></button>;
  const language = <select aria-label="Language" className="h-10 cursor-pointer rounded-xl border border-stone-200 bg-white px-2 text-sm font-semibold text-leaf-800" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>;
  const sideLinks = (
    <nav className="space-y-1" aria-label="Main">
      {appItems.map(([to, k, Icon]) => <NavLink key={to} to={to} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold ${isActive ? 'bg-leaf-700 text-white' : 'text-stone-600 hover:bg-leaf-50 hover:text-leaf-800'}`}><Icon size={18} aria-hidden />{t(k)}</NavLink>)}
      <button onClick={signOut} className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-stone-600 hover:bg-red-50 hover:text-red-700"><LogOut size={18} aria-hidden />{t('signout')}</button>
    </nav>
  );
  const lowToggle = (
    <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={lowData} onChange={(e) => setLowData(e.target.checked)} className="size-4 accent-leaf-600" />{t('lowdata')} (hides photos)</label>
  );
  const banner = (
    <>
      {voice && <p role="status" className="bg-leaf-100 px-4 py-2 text-sm font-medium text-leaf-900">{voice}</p>}
      {lowData && <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-soil-100 px-4 py-2 text-sm text-soil-700"><ImageOff size={16} aria-hidden />Photos are hidden to save data.<button className="cursor-pointer font-bold underline" onClick={() => setLowData(false)}>Show photos</button></p>}
    </>
  );

  if (app) return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-6 overflow-y-auto border-r border-stone-200 bg-white p-4 lg:flex"><Brand />{sideLinks}<div className="mt-auto space-y-3 border-t border-stone-100 pt-4 text-stone-600">{lowToggle}<a href="tel:18001801551" className="flex items-center gap-2 text-sm font-semibold text-leaf-800"><Phone size={16} aria-hidden />Kisan helpline 1800-180-1551</a></div></aside>
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-stone-200 bg-white/95 px-4 py-2.5 backdrop-blur sm:px-6">
        <span className="lg:hidden"><Brand /></span>
        <p className="hidden text-sm text-stone-500 lg:block">{t('tagline')}</p>
        <div className="ml-auto flex items-center gap-2">{mic}{language}<button className="icon-btn lg:!hidden" onClick={() => setOpen(true)} aria-label="Menu" aria-expanded={open}><Menu size={18} aria-hidden /></button></div>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
          <button className="absolute inset-0 bg-leaf-900/50" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 w-72 max-w-[85vw] space-y-4 overflow-y-auto bg-white p-4">
            <div className="flex items-center justify-between"><Brand /><button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close"><X size={18} aria-hidden /></button></div>
            {sideLinks}{lowToggle}
          </div>
        </div>
      )}
      {banner}
      <main className="pb-24 lg:pb-10"><Outlet /></main>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Quick">
        {appItems.slice(0, 5).map(([to, k, Icon]) => <NavLink key={to} to={to} className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-center text-[11px] leading-tight font-semibold ${isActive ? 'text-leaf-700' : 'text-stone-500'}`}><Icon size={20} aria-hidden /><span className="line-clamp-1">{t(k)}</span></NavLink>)}
      </nav>
    </div>
  );

  const footerCols: [string, [string, string][]][] = [
    ['Farm', [['All tools', '/modules'], ['AI tools', '/ai'], ['Weather', '/m/weather'], ['Schemes', '/m/schemes']]],
    ['Trade', [['Marketplace', '/market'], ['Auctions', '/m/auction'], ['Market prices', '/m/prices'], ['Community', '/community']]],
    ['Help', [['Contact us', '/#contact'], user ? ['My profile', '/profile'] : ['Sign in', '/signin'], ['Privacy Policy', '/privacy']]],
  ];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="wrap !max-w-7xl flex h-16 items-center gap-4">
          <Brand />
          <nav className="mx-auto hidden items-center gap-1 lg:flex" aria-label="Main">
            {siteLinks.map(([to, k]) => <NavLink key={to} to={to} end className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold hover:bg-leaf-50 hover:text-leaf-800 ${isActive && !to.includes('#') ? 'text-leaf-700' : 'text-stone-600'}`}>{t(k)}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            <span className="max-sm:hidden">{mic}</span>{language}
            {user ? <Link to="/dashboard" className="btn btn-sm !min-h-10 max-sm:!hidden">{t('dashboard')}</Link>
              : <><Link to="/signin" className="btn-light btn-sm !min-h-10 max-sm:!hidden">{t('signin')}</Link><Link to="/signup" className="btn btn-sm !min-h-10 max-sm:!hidden">{t('signup')}</Link></>}
            <button className="icon-btn lg:!hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">{open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}</button>
          </div>
        </div>
        {open && (
          <nav className="space-y-1 border-t border-stone-100 px-4 py-3 lg:hidden" aria-label="Mobile">
            {siteLinks.map(([to, k]) => <NavLink key={to} to={to} end onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-lg px-3 font-semibold text-stone-700 hover:bg-leaf-50">{t(k)}</NavLink>)}
            <div className="flex flex-wrap items-center gap-2 pt-2">{mic}{user ? <button onClick={signOut} className="btn-light btn-sm !min-h-10">{t('signout')}</button> : <><Link to="/signin" className="btn-light btn-sm !min-h-10">{t('signin')}</Link><Link to="/signup" className="btn btn-sm !min-h-10">{t('signup')}</Link></>}</div>
          </nav>
        )}
      </header>
      {banner}
      <main className="flex-1"><Outlet /></main>
      <footer className="bg-leaf-900 text-leaf-100">
        <div className="wrap grid grid-cols-2 gap-8 py-12 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1"><Brand light /><p className="mt-3 max-w-xs text-sm">{t('tagline')}</p>
            <a href="tel:18001801551" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"><Phone size={16} aria-hidden />Kisan Call Centre: 1800-180-1551</a></div>
          {footerCols.map(([h, ls]) => <div key={h}><p className="mb-2 font-display font-bold text-white">{h}</p>{ls.map(([l, to]) => <Link key={to} to={to} className="block py-1.5 text-sm hover:text-sprout">{l}</Link>)}</div>)}
        </div>
        <div className="wrap flex flex-wrap justify-between gap-3 border-t border-white/10 py-4 text-sm">{lowToggle}<span className="opacity-70">Made for farmers in India</span></div>
      </footer>
    </div>
  );
}
