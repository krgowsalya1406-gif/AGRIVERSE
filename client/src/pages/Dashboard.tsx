import { Link } from 'react-router-dom';
import { inr, day, today, api } from '../lib/api';
import { useApp } from '../lib/app';
import { useLoad } from '../lib/useLoad';
import { MODULES } from '../data/modules';
import { Page, State, Note } from '../components/ui';
import { ModuleGrid } from './Module';

const Card = ({ title, to, children }: { title: string; to: string; children: React.ReactNode }) => (
  <section className="card"><div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><Link to={to} className="text-sm font-semibold text-leaf-700">Open →</Link></div>{children}</section>
);
const none = (s: string) => <p className="text-sm text-stone-500">{s}</p>;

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
  return (
    <Page title={`${t('welcome')}, ${u.name} 👋`} sub={[u.village, u.district, u.state].filter(Boolean).join(', ')}
      actions={<Link to="/profile" className="btn-light btn-sm">{t('profile')}</Link>}>
      <State loading={loading} error={error} />
      {d && farming && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[[d.farm?.farm_name || 'My farm', d.farm?.area_acres != null ? `${d.farm.area_acres} acres` : 'Add area'],
            [t('crops'), String(d.crops.length)], [t('expenses'), inr(d.money.expenses)], ['Estimated income', inr(d.money.income + d.money.salesPending)]].map(([l, v]) => (
            <div key={l} className="card"><p className="text-sm text-stone-500">{l}</p><p className="text-2xl font-bold text-leaf-900">{v}</p></div>
          ))}
        </div>
      )}
      {weather.data?.alerts.map((a: any) => <Note key={a.day + a.text} tone="warn"><b>{day(a.day)}:</b> {a.text}</Note>)}
      {d && (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          {farming && <Card title={t('crops')} to="/m/cultivation">
            {d.crops.length ? d.crops.map((c: any) => <div key={c.id} className="flex justify-between border-t border-stone-100 py-1.5"><span>{c.name} <span className="badge">{c.stage}</span></span><span className={c.health === 'healthy' ? 'text-leaf-700' : 'font-semibold text-amber-700'}>● {c.health}</span></div>) : none('Add a crop to see its health and harvest date.')}
          </Card>}
          <Card title={t('weather')} to="/m/weather">
            {weather.data ? <><p className="text-3xl font-bold">{weather.data.current.temperature_2m ?? '—'}°C</p><p className="text-sm text-stone-600">{weather.data.name} · rain today {weather.data.daily.precipitation_sum[0]} mm</p></> : none(weather.loading ? 'Loading…' : weather.error || 'Add your district in your profile.')}
          </Card>
          {farming && <>
            <Card title={t('tasks')} to="/m/cultivation">
              {d.tasks.length ? d.tasks.slice(0, 6).map((x: any) => <div key={x.id} className="border-t border-stone-100 py-1.5"><Link to={`/m/${x.module}`}>{x.title}</Link><div className={`text-xs ${x.due_date < today() ? 'font-semibold text-red-700' : 'text-stone-500'}`}>{x.due_date < today() ? 'Overdue · ' : ''}{day(x.due_date)}</div></div>) : none('Nothing scheduled.')}
            </Card>
            <Card title="Irrigation reminders" to="/m/irrigation">
              {irrigation.length ? irrigation.map((x: any) => <p key={x.id} className="py-1">💧 {x.title} — {day(x.due_date)}</p>) : none('No irrigation scheduled.')}
            </Card>
            <Card title="Harvest schedule" to="/m/harvest">
              {d.crops.some((c: any) => c.expected_harvest) ? d.crops.filter((c: any) => c.expected_harvest).map((c: any) => <p key={c.id} className="py-1">🧺 {c.name} — {day(c.expected_harvest)}</p>) : none('Add an expected harvest date to a crop.')}
            </Card>
            <Card title={t('prices')} to="/m/prices">{none(status?.prices ? 'Search today’s mandi rates.' : 'Live prices are not configured yet.')}</Card>
          </>}
          <Card title="Marketplace orders" to="/orders">
            {d.orders.length ? d.orders.map((o: any) => <p key={o.id} className="border-t border-stone-100 py-1.5 text-sm">#{o.id} {o.item_name} · {inr(o.total)} <span className="badge">{o.status}</span></p>) : none('No orders yet.')}
          </Card>
          <Card title={t('bookings')} to="/bookings">
            {d.bookings.length ? d.bookings.map((b: any) => <p key={b.id} className="border-t border-stone-100 py-1.5 text-sm">{b.incoming ? '⬇' : '⬆'} {b.title} <span className="badge">{b.status}</span></p>) : none('No bookings yet.')}
          </Card>
          <Card title="AI recommendations" to="/ai">{none(status?.ai ? 'Ask for advice based on your farm and crops.' : 'AI is not configured yet, so no recommendations are shown.')}</Card>
          <section className="card">
            <div className="mb-2 flex justify-between"><h2 className="text-lg font-bold">{t('notifications')}</h2>{notes.data?.some((n) => !n.read) && <button className="text-sm font-semibold text-leaf-700" onClick={() => api('/notifications/read', 'POST', {}).then(notes.reload)}>Mark all read</button>}</div>
            {notes.data?.length ? notes.data.slice(0, 6).map((n) => <Link key={n.id} to={n.link || '/dashboard'} className={`block border-t border-stone-100 py-1.5 text-sm ${n.read ? 'text-stone-500' : 'font-semibold'}`}>{n.message}</Link>) : none('No notifications.')}
          </section>
        </div>
      )}
      <ModuleGrid items={quick.map((s) => MODULES.find((m) => m.slug === s)!)} />
    </Page>
  );
}
