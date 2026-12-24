import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useApp } from '../lib/app';
import { LANGS, type Lang, type Key } from '../lib/i18n';
import { canListen, listen, routeFor } from '../lib/voice';

export default function Layout() {
  const { user, setUser, t, lang, setLang, lowData, setLowData } = useApp();
  const [open, setOpen] = useState(false);
  const [voice, setVoice] = useState('');
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => { setOpen(false); if (!loc.hash) window.scrollTo(0, 0); }, [loc.pathname, loc.hash]);

  const links: [string, Key][] = user
    ? [['/dashboard', 'dashboard'], ['/modules', 'modules'], ['/ai', 'ai'], ['/market', 'marketplace'], ['/orders', 'orders'], ['/bookings', 'bookings'], ['/community', 'community'], ['/m/schemes', 'schemes'], ...(user.role === 'admin' ? [['/admin', 'admin'] as [string, Key]] : [])]
    : [['/', 'home'], ['/#about', 'about'], ['/#services', 'services'], ['/#features', 'features'], ['/market', 'marketplace'], ['/#contact', 'contact']];

  const speakNav = () => {
    setVoice('Listening…');
    listen(lang, (text) => { const to = routeFor(text); if (to) nav(to); setVoice(to ? '' : `Heard “${text}”. Try “weather”, “prices” or “market”.`); },
      (err) => setVoice((v) => err || (v === 'Listening…' ? '' : v)));
  };
  const signOut = () => api('/auth/logout', 'POST', {}).then(() => { setUser(null); nav('/'); });

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <Link to="/" className="font-display text-xl font-bold tracking-wide text-leaf-800">🌾 AGRIVERSE</Link>
          <div className="ml-auto flex items-center gap-1.5">
            {canListen() && <button onClick={speakNav} className="btn-light btn-sm" aria-label={t('voice')} title={t('voice')}>🎤</button>}
            <select aria-label="Language" className="min-h-9 rounded-full border border-stone-300 bg-white px-2 text-sm" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <button onClick={() => setLowData(!lowData)} aria-pressed={lowData} title={t('lowdata')} aria-label={t('lowdata')} className={`btn-sm rounded-full border px-2.5 ${lowData ? 'border-leaf-700 bg-leaf-100' : 'border-stone-300'}`}>🐢</button>
            {user ? <button onClick={signOut} className="btn-light btn-sm max-sm:hidden">{t('signout')}</button> : <><Link to="/signin" className="btn-light btn-sm">{t('signin')}</Link><Link to="/signup" className="btn btn-sm max-sm:hidden">{t('signup')}</Link></>}
            <button className="btn-light btn-sm xl:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">☰</button>
          </div>
          <nav className={`${open ? 'flex' : 'hidden'} w-full flex-col gap-1 xl:flex xl:flex-row xl:justify-center`}>
            {links.map(([to, k]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `rounded-full px-3 py-2 text-sm font-medium hover:bg-leaf-50 ${isActive && !to.includes('#') ? 'bg-leaf-100 text-leaf-900' : 'text-stone-700'}`}>{t(k)}</NavLink>)}
            {user ? <button onClick={signOut} className="px-3 py-2 text-left text-sm font-medium sm:hidden">{t('signout')}</button> : <Link to="/signup" className="btn sm:hidden">{t('signup')}</Link>}
          </nav>
          {voice && <p role="status" className="w-full text-sm text-leaf-800">{voice}</p>}
        </div>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="bg-leaf-900 text-leaf-100">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-4">
          <div><p className="font-display text-xl font-bold text-white">🌾 AGRIVERSE</p><p className="mt-2 text-sm">{t('tagline')}</p></div>
          {[['Farm', [['All tools', '/modules'], ['AI tools', '/ai'], ['Weather', '/m/weather'], ['Schemes', '/m/schemes']]], ['Trade', [['Marketplace', '/market'], ['Auctions', '/m/auction'], ['Market prices', '/m/prices'], ['Community', '/community']]], ['Help', [['Kisan Call Centre: 1800-180-1551', 'tel:18001801551'], ['Contact us', '/#contact'], ['Sign in', '/signin'], ['Privacy Policy', '/privacy']]]].map(([h, ls]) => (
            <div key={h as string}><p className="font-semibold text-white">{h as string}</p>{(ls as string[][]).map(([l, to]) => to.startsWith('tel:') ? <a key={to} href={to} className="block py-1 text-sm hover:underline">{l}</a> : <Link key={to} to={to} className="block py-1 text-sm hover:underline">{l}</Link>)}</div>
          ))}
        </div>
      </footer>
    </div>
  );
}
