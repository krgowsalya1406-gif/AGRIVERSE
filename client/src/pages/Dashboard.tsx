import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Sprout, Wheat, NotebookPen, IndianRupee, CloudSun, ListChecks, Droplets, ShoppingBasket, ReceiptText, CalendarCheck, Sparkles, Bell, ArrowRight, MapPin, type LucideIcon } from 'lucide-react';
import { inr, day, today, api } from '../lib/api';
import { useApp } from '../lib/app';
import { useLoad } from '../lib/useLoad';
import { MODULES } from '../data/modules';
import { State, Note, Photo } from '../components/ui';
import { ModuleGrid } from './Module';

const Card = ({ title, to, icon: Icon, action, children }: { title: string; to?: string; icon: LucideIcon; action?: ReactNode; children: ReactNode }) => (
  <section className="card">
    <div className="mb-3 flex items-center gap-3"><span className="icon-tile !size-9"><Icon size={18} aria-hidden /></span><h2 className="flex-1 text-base font-bold">{title}</h2>
      {action}{to && <Link to={to} aria-label={`Open ${title}`} className="icon-btn !size-9 !border-transparent"><ArrowRight size={18} aria-hidden /></Link>}</div>
    {children}
  </section>
);
const none = (s: string) => <p className="text-sm text-stone-500">{s}</p>;
const row = 'border-t border-stone-100 py-2.5 text-sm first:border-t-0';

export default function Dashboard() {
  const { user, t, status } = useApp();
  const { data: d, error, loading } = useLoad<any>('/dashboard');
  const weather = useLoad<any>(user?.district ? `/weather?place=${encodeURIComponent(user.district)}` : null);
  const notes = useLoad<any[]>('/notifications');
  const u = user!;
  const quick = u.role === 'farmer' ? ['cultivation', 'weather', 'market', 'expenses', 'disease', 'schemes', 'irrigation', 'auction']
    : u.role === 'buyer' ? ['market', 'auction', 'orders', 'prices'] : ['machinery', 'transport', 'storage', 'drones', 'packaging', 'vet', 'labour', 'seeds'];
  const irrigation = d?.tasks.filter((x: any) => x.module === 'irrigation') ?? [];
  const farming = u.role === 'farmer';
  const place = [u.village, u.district, u.state].filter(Boolean).join(', ');
  return (
    <div className="wrap space-y-5 py-6 sm:py-8">
      <div className="relative isolate overflow-hidden rounded-3xl bg-leaf-900 text-white">
        <Photo name="hero" eager className="absolute inset-0 -z-20 h-full w-full" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-leaf-900/95 via-leaf-900/80 to-leaf-900/40" />
        <div className="flex flex-wrap items-end justify-between gap-5 p-5 sm:p-8">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">{t('welcome')}, {u.name}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-leaf-100"><MapPin size={16} aria-hidden />{place || <Link to="/profile" className="underline">Add your district</Link>}</p>
            <Link to="/profile" className="btn-light btn-sm mt-4">{t('profile')}</Link>
          </div>
          <Link to="/m/weather" className="min-w-56 rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur hover:bg-white/20">
            <p className="flex items-center gap-2 text-sm font-semibold text-sprout"><CloudSun size={18} aria-hidden />{t('weather')}</p>
            {weather.data ? <><p className="mt-1 font-display text-4xl font-bold">{weather.data.current.temperature_2m ?? '—'}°C</p><p className="text-sm text-leaf-100">{weather.data.name}. Rain today {weather.data.daily.precipitation_sum[0]} mm</p></>
              : <p className="mt-1 max-w-56 text-sm text-leaf-100">{weather.loading ? 'Loading…' : weather.error || 'Add your district in your profile.'}</p>}
          </Link>
        </div>
      </div>
      <State loading={loading} error={error} />
      {weather.data?.alerts.map((a: any) => <Note key={a.day + a.text} tone="warn"><b>{day(a.day)}:</b> {a.text}</Note>)}
      {d && farming && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([[Sprout, d.farm?.farm_name || 'My farm', d.farm?.area_acres != null ? `${d.farm.area_acres} acres` : 'Add area', '/profile'],
            [Wheat, t('crops'), String(d.crops.length), '/m/cultivation'], [NotebookPen, t('expenses'), inr(d.money.expenses), '/m/expenses'], [IndianRupee, 'Estimated income', inr(d.money.income + d.money.salesPending), '/m/profit']] as const).map(([Icon, l, v, to]) => (
            <Link key={l} to={to} className="card card-hover !p-4 sm:!p-5"><span className="icon-tile !size-9"><Icon size={18} aria-hidden /></span><p className="mt-3 text-sm text-stone-500">{l}</p><p className="font-display text-xl font-bold break-words text-leaf-900 sm:text-2xl">{v}</p></Link>
          ))}
        </div>
      )}
      {d && (
        <div className={`grid items-start gap-4 ${farming ? 'xl:grid-cols-[1.5fr_1fr]' : ''}`}>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {farming && <>
              <Card title={t('crops')} to="/m/cultivation" icon={Wheat}>
                {d.crops.length ? d.crops.map((c: any) => <div key={c.id} className={`${row} flex justify-between gap-2`}><span>{c.name} <span className="badge">{c.stage}</span></span><span className={c.health === 'healthy' ? 'font-semibold text-leaf-700' : 'font-semibold text-amber-700'}>{c.health}</span></div>) : none('Add a crop to see its health and harvest date.')}
              </Card>
              <Card title={t('tasks')} to="/m/cultivation" icon={ListChecks}>
                {d.tasks.length ? d.tasks.slice(0, 6).map((x: any) => <div key={x.id} className={row}><Link to={`/m/${x.module}`} className="font-medium">{x.title}</Link><div className={`text-xs ${x.due_date < today() ? 'font-semibold text-red-700' : 'text-stone-500'}`}>{x.due_date < today() ? 'Overdue, ' : ''}{day(x.due_date)}</div></div>) : none('Nothing scheduled.')}
              </Card>
              <Card title="Irrigation reminders" to="/m/irrigation" icon={Droplets}>
                {irrigation.length ? irrigation.map((x: any) => <p key={x.id} className={row}>{x.title}: {day(x.due_date)}</p>) : none('No irrigation scheduled.')}
              </Card>
              <Card title="Harvest schedule" to="/m/harvest" icon={ShoppingBasket}>
                {d.crops.some((c: any) => c.expected_harvest) ? d.crops.filter((c: any) => c.expected_harvest).map((c: any) => <p key={c.id} className={row}>{c.name}: {day(c.expected_harvest)}</p>) : none('Add an expected harvest date to a crop.')}
              </Card>
              <Card title={t('prices')} to="/m/prices" icon={IndianRupee}>{none(status?.prices ? 'Search today’s mandi rates.' : 'Live prices are not configured yet.')}</Card>
            </>}
            <Card title="Marketplace orders" to="/orders" icon={ReceiptText}>
              {d.orders.length ? d.orders.map((o: any) => <p key={o.id} className={row}>#{o.id} {o.item_name}, {inr(o.total)} <span className="badge">{o.status}</span></p>) : none('No orders yet.')}
            </Card>
            <Card title={t('bookings')} to="/bookings" icon={CalendarCheck}>
              {d.bookings.length ? d.bookings.map((b: any) => <p key={b.id} className={row}>{b.incoming ? 'Received' : 'Sent'}: {b.title} <span className="badge">{b.status}</span></p>) : none('No bookings yet.')}
            </Card>
          </div>
          <div className={`grid items-start gap-4 ${farming ? '' : 'sm:grid-cols-2'}`}>
            <Card title={t('notifications')} icon={Bell} action={notes.data?.some((n) => !n.read) && <button className="cursor-pointer text-sm font-semibold text-leaf-700" onClick={() => api('/notifications/read', 'POST', {}).then(notes.reload)}>Mark all read</button>}>
              {notes.data?.length ? notes.data.slice(0, 6).map((n) => <Link key={n.id} to={n.link || '/dashboard'} className={`block ${row} ${n.read ? 'text-stone-500' : 'font-semibold'}`}>{n.message}</Link>) : none('No notifications.')}
            </Card>
            <Card title="AI recommendations" to="/ai" icon={Sparkles}>{none(status?.ai ? 'Ask for advice based on your farm and crops.' : 'AI is not configured yet, so no recommendations are shown.')}</Card>
          </div>
        </div>
      )}
      <h2 className="pt-3 text-xl font-bold text-leaf-900">Your tools</h2>
      <ModuleGrid items={quick.map((s) => MODULES.find((m) => m.slug === s)!)} />
    </div>
  );
}
