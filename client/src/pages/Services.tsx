import { useState } from 'react';
import { Plus, Phone, CalendarCheck } from 'lucide-react';
import { api, inr, day, today } from '../lib/api';
import { useApp } from '../lib/app';
import { useLoad } from '../lib/useLoad';
import { Page, Form, State, Empty, NeedSignIn, Note } from '../components/ui';

export function Services({ category: base }: { category: string }) {
  const { user } = useApp();
  const [category, setCategory] = useState(base);
  const [district, setDistrict] = useState('');
  const [booking, setBooking] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const { data, error, loading, reload } = useLoad<any[]>(`/listings?category=${category}&district=${encodeURIComponent(district)}`);
  const labour = category.startsWith('labour');
  const canList = user && (labour || ['provider', 'admin'].includes(user.role) || (user.role === 'farmer' && category === 'machinery'));
  return (
    <section className="card space-y-4">
      {labour && (
        <div className="flex gap-2">
          {[['labour_job', 'Jobs on farms'], ['labour_worker', 'Workers available']].map(([v, l]) => <button key={v} className={category === v ? 'btn btn-sm' : 'btn-light btn-sm'} onClick={() => setCategory(v)}>{l}</button>)}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input className="input max-w-xs" placeholder="Filter by district" aria-label="District" value={district} onChange={(e) => setDistrict(e.target.value)} />
        {canList && <button className="btn" onClick={() => setAdding(!adding)}>{adding ? 'Close' : <><Plus size={18} aria-hidden />Post a listing</>}</button>}
      </div>
      {adding && (
        <div className="rounded-xl bg-leaf-50 p-4">
          <Form submit="Publish" fields={[
            { name: 'title', label: labour ? 'Job or skill' : 'Service name', required: true },
            { name: 'district', label: 'District', required: true, value: user?.district },
            { name: 'price', label: 'Price / wage (₹)', type: 'number' },
            { name: 'price_unit', label: 'Per', options: ['day', 'hour', 'acre', 'km', 'quintal per month', 'piece', 'visit'] },
            { name: 'phone', label: 'Contact phone', required: true, value: user?.mobile },
            { name: 'description', label: 'Details', type: 'textarea' },
          ]} onSubmit={async (v) => { await api('/listings', 'POST', { ...v, category }); setAdding(false); reload(); }} />
        </div>
      )}
      <State loading={loading} error={error} />
      {data?.length === 0 && <Empty>No listings here yet{district && ` for “${district}”`}. Providers can sign up and post their services.</Empty>}
      <div className="grid gap-3 sm:grid-cols-2">
        {data?.map((l) => (
          <article key={l.id} className="rounded-xl border border-stone-200 p-4">
            <h3 className="font-semibold">{l.title}</h3>
            <p className="text-sm text-stone-600">{l.owner_name} · {l.district}</p>
            {l.price != null && <p className="font-bold text-leaf-800">{inr(l.price)} / {l.price_unit}</p>}
            {l.description && <p className="mt-1 text-sm">{l.description}</p>}
            {l.phone && <a className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-leaf-700 underline" href={`tel:${l.phone}`}><Phone size={14} aria-hidden />{l.phone}</a>}
            {user && l.owner_id === user.id
              ? <button className="btn-light btn-sm mt-3" onClick={() => confirm('Remove this listing?') && api(`/listings/${l.id}`, 'DELETE').then(reload)}>Remove</button>
              : <button className="btn btn-sm mt-3" onClick={() => setBooking(booking === l.id ? null : l.id)}>{labour ? 'Apply / hire' : 'Request booking'}</button>}
            {booking === l.id && (
              <div className="mt-3">{user
                ? <Form submit="Send request" fields={[{ name: 'needed_on', label: 'Date needed', type: 'date', required: true, value: today() }, { name: 'note', label: 'Note' }]}
                    onSubmit={async (v) => { await api(`/listings/${l.id}/bookings`, 'POST', v); return 'Request sent. Follow it under Bookings.'; }} />
                : <NeedSignIn what="book" />}</div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function Bookings() {
  const { user, t } = useApp();
  const { data, error, loading, reload } = useLoad<any[]>('/bookings');
  const [err, setErr] = useState('');
  const act = (id: number, status: string) => api(`/bookings/${id}`, 'PATCH', { status }).then(reload).catch((e) => setErr(e.message));
  return (
    <Page title={t('bookings')} sub="Requests you sent and requests for your listings." icon={CalendarCheck}>
      <State loading={loading} error={error || err} />
      {data?.length === 0 && <Empty>No bookings yet.</Empty>}
      {data?.map((b) => {
        const incoming = b.owner_id === user!.id;
        return (
          <article key={b.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div><b>{b.title}</b> <span className="badge">{b.status}</span>
              <p className="text-sm text-stone-600">{day(b.needed_on)} · {incoming ? `From ${b.requester_name} (${b.requester_phone || 'no phone'})` : `Provider ${b.owner_name} (${b.owner_phone})`}</p>
              {b.note && <p className="text-sm">{b.note}</p>}</div>
            <div className="flex gap-2">
              {incoming && b.status === 'requested' && <><button className="btn btn-sm" onClick={() => act(b.id, 'accepted')}>Accept</button><button className="btn-light btn-sm" onClick={() => act(b.id, 'rejected')}>Reject</button></>}
              {incoming && b.status === 'accepted' && <button className="btn btn-sm" onClick={() => act(b.id, 'completed')}>Mark completed</button>}
              {!incoming && ['requested', 'accepted'].includes(b.status) && <button className="btn-light btn-sm" onClick={() => act(b.id, 'cancelled')}>Cancel</button>}
            </div>
          </article>
        );
      })}
      <Note>Payment for services is agreed and paid directly between you and the provider.</Note>
    </Page>
  );
}
