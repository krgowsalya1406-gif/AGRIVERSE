import { useState } from 'react';
import { Wheat, Carrot, Apple, Bean, Flame, Milk, Package, Plus, Store, ReceiptText, ArrowLeft, Printer, Phone, type LucideIcon } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api, inr, day } from '../lib/api';
import { useApp } from '../lib/app';
import { useLoad } from '../lib/useLoad';
import { Page, Form, State, Empty, NeedSignIn, Note, type Field } from '../components/ui';

const CATS = ['grains', 'vegetables', 'fruits', 'pulses', 'spices', 'dairy', 'other'];
const CAT_ICONS: Record<string, LucideIcon> = { grains: Wheat, vegetables: Carrot, fruits: Apple, pulses: Bean, spices: Flame, dairy: Milk, other: Package };

export function ProductCard({ p }: { p: any }) {
  const { lowData } = useApp();
  const CatIcon = CAT_ICONS[p.category] ?? Package;
  return (
    <Link to={`/market/${p.id}`} className="card card-hover overflow-hidden !p-0">
      {p.image_id && !lowData
        ? <img src={`/api/images/${p.image_id}`} alt={p.name} loading="lazy" className="h-40 w-full object-cover" />
        : <div className="grid h-40 place-items-center bg-soil-100 text-soil-500"><CatIcon size={44} strokeWidth={1.5} aria-hidden /></div>}
      <div className="p-4">
        <h3 className="font-semibold">{p.name}</h3>
        <p className="text-lg font-bold text-leaf-800">{inr(p.price)} <span className="text-sm font-normal">/ {p.unit}</span></p>
        <p className="text-sm text-stone-600">{p.district} · {p.farmer_name}</p>
        <p className="text-sm text-stone-500">{p.quantity > 0 ? `${p.quantity} ${p.unit} available` : 'Sold out'}{p.rating && ` · ★ ${p.rating} (${p.review_count})`}</p>
      </div>
    </Link>
  );
}

const productFields = (p: any, district?: string): Field[] => [
  { name: 'name', label: 'Product name', required: true, value: p?.name },
  { name: 'category', label: 'Category', options: CATS, value: p?.category },
  { name: 'quantity', label: 'Quantity available', type: 'number', required: true, value: p?.quantity },
  { name: 'unit', label: 'Unit', options: ['kg', 'quintal', 'tonne', 'litre', 'dozen', 'piece'], value: p?.unit },
  { name: 'price', label: 'Price per unit (₹)', type: 'number', required: true, value: p?.price },
  { name: 'quality', label: 'Quality / grade', value: p?.quality ?? '' },
  { name: 'district', label: 'District', required: true, value: p?.district ?? district },
  { name: 'state', label: 'State', value: p?.state ?? '' },
  { name: 'description', label: 'Description', type: 'textarea', value: p?.description ?? '' },
  { name: 'image', label: p ? 'Replace photo (max 2 MB)' : 'Photo (max 2 MB)', type: 'file', wide: true },
];

export default function Market() {
  const { user, t } = useApp();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'browse' | 'mine'>('browse');
  const [edit, setEdit] = useState<any>(null); // product, 'new', or null
  const farmer = user?.role === 'farmer';
  const { data, error, loading, reload } = useLoad<any[]>(tab === 'mine' ? '/products/mine' : `/products?${query}`);
  return (
    <Page title={t('marketplace')} sub="Buy directly from farmers. Compare prices and search by location." icon={Store} photo="market"
      actions={farmer ? <button className="btn" onClick={() => setEdit(edit ? null : 'new')}>{edit ? 'Close' : <><Plus size={18} aria-hidden />Sell a product</>}</button> : !user && <Link to="/signup" className="btn">Sell or buy — join free</Link>}>
      {edit && (
        <div className="card"><h2 className="mb-3 text-xl font-bold">{edit === 'new' ? 'List a product' : `Edit ${edit.name}`}</h2>
          <Form key={edit.id ?? 'new'} submit="Save product" fields={productFields(edit === 'new' ? null : edit, user?.district)} onSubmit={async (_, fd) => {
            const file = fd.get('image') as File;
            if (!file?.size) fd.delete('image'); else if (file.size > 2 * 1024 * 1024) throw new Error('Photo must be under 2 MB');
            await api(edit === 'new' ? '/products' : `/products/${edit.id}`, edit === 'new' ? 'POST' : 'PUT', fd);
            setEdit(null); setTab('mine'); reload();
          }} /></div>
      )}
      {farmer && <div className="seg w-fit"><button className={tab === 'browse' ? 'btn btn-sm' : 'btn-light btn-sm'} onClick={() => setTab('browse')}>Browse</button><button className={tab === 'mine' ? 'btn btn-sm' : 'btn-light btn-sm'} onClick={() => setTab('mine')}>My products</button></div>}
      {tab === 'browse' && (
        <form className="card grid gap-2 sm:grid-cols-5" onSubmit={(e) => { e.preventDefault(); setQuery(new URLSearchParams([...new FormData(e.currentTarget)].filter(([, v]) => v) as [string, string][]).toString()); }}>
          <input className="input" name="search" placeholder="Product" aria-label="Product" />
          <input className="input" name="district" placeholder="District" aria-label="District" />
          <select className="input capitalize" name="category" aria-label="Category"><option value="">All categories</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
          <select className="input" name="sort" aria-label="Sort"><option value="">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select>
          <button className="btn">{t('search')}</button>
        </form>
      )}
      <State loading={loading} error={error} />
      {data?.length === 0 && <Empty>{tab === 'mine' ? 'You have not listed anything yet.' : 'No products found.'}</Empty>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((p) => tab === 'mine' ? (
          <div key={p.id} className="space-y-2"><ProductCard p={p} />
            <div className="flex gap-2"><button className="btn-light btn-sm" onClick={() => { setEdit(p); scrollTo(0, 0); }}>Edit / update stock</button>
              <button className="btn-light btn-sm" onClick={() => confirm(`Remove ${p.name}?`) && api(`/products/${p.id}`, 'DELETE').then(reload)}>Remove</button>
              {p.status === 'hidden' && <span className="badge">hidden by admin</span>}</div></div>
        ) : <ProductCard key={p.id} p={p} />)}
      </div>
    </Page>
  );
}

export function Product() {
  const { id } = useParams();
  const { user, lowData } = useApp();
  const { data: p, error, loading, reload } = useLoad<any>(`/products/${id}`);
  return (
    <Page title={p?.name || 'Product'} actions={<Link to="/market" className="btn-light btn-sm"><ArrowLeft size={16} aria-hidden />Marketplace</Link>}>
      <State loading={loading} error={error} />
      {p && (
        <div className="grid items-start gap-5 md:grid-cols-2">
          <div className="card space-y-2">
            {p.image_id && !lowData && <img src={`/api/images/${p.image_id}`} alt={p.name} className="max-h-96 w-full rounded-xl object-cover" />}
            <p className="text-3xl font-bold text-leaf-800">{inr(p.price)} <span className="text-base font-normal">/ {p.unit}</span></p>
            <p>{p.quantity} {p.unit} available · {p.quality || 'Grade not stated'}</p>
            <p className="text-stone-600">{p.farmer_name}, {[p.village, p.district, p.state].filter(Boolean).join(', ')}</p>
            {p.farmer_mobile && <a href={`tel:${p.farmer_mobile}`} className="btn-light"><Phone size={16} aria-hidden />{p.farmer_mobile}</a>}
            {p.description && <p>{p.description}</p>}
          </div>
          <div className="space-y-5">
            {!user && <NeedSignIn what="order or contact the farmer" />}
            {user?.role === 'buyer' && p.quantity > 0 && (
              <div className="card"><h3 className="mb-3 text-lg font-semibold">Place an order</h3>
                <Form submit="Place order" fields={[{ name: 'quantity', label: `Quantity (${p.unit})`, type: 'number', required: true }, { name: 'address', label: 'Delivery address', type: 'textarea', required: true }]}
                  onSubmit={async (v) => { await api('/orders', 'POST', { ...v, product_id: p.id }); reload(); return 'Order sent to the farmer. Follow it under Orders.'; }} /></div>
            )}
            {user?.role === 'buyer' && (
              <div className="card"><h3 className="mb-3 text-lg font-semibold">Ask the farmer</h3>
                <Form submit="Send message" fields={[{ name: 'message', label: 'Message', type: 'textarea', required: true }]} onSubmit={async (v) => { await api(`/products/${p.id}/enquiries`, 'POST', v); return 'Message sent.'; }} /></div>
            )}
            {user && user.role !== 'buyer' && <Note>Orders are placed from a buyer account.</Note>}
            <div className="card"><h3 className="mb-2 text-lg font-semibold">Reviews</h3>
              {p.reviews.length === 0 ? <p className="text-stone-500">No reviews yet. Only buyers with a delivered order can review.</p>
                : p.reviews.map((r: any, i: number) => <div key={i} className="border-t border-stone-100 py-2"><b>{'★'.repeat(r.rating)}</b> {r.name} <span className="text-xs text-stone-500">{day(r.created_at)}</span><p>{r.comment}</p></div>)}</div>
          </div>
        </div>
      )}
    </Page>
  );
}

export function Orders() {
  const { user, t } = useApp();
  const { data, error, loading, reload } = useLoad<any[]>('/orders');
  const enq = useLoad<any[]>('/enquiries');
  const [err, setErr] = useState('');
  const [open, setOpen] = useState('');
  const run = (url: string, method: string, body: unknown) => { setErr(''); api(url, method, body).then(reload).catch((e) => setErr(e.message)); };
  return (
    <Page title={t('orders')} sub="Orders, deliveries, payments and invoices." icon={ReceiptText} actions={<button className="btn-light btn-sm no-print" onClick={() => print()}><Printer size={16} aria-hidden />Print</button>}>
      <State loading={loading} error={error || err} />
      {data?.length === 0 && <Empty>No orders yet.</Empty>}
      {data?.map((o) => {
        const selling = o.farmer_id === user!.id;
        const upi = !selling && o.farmer_upi && `upi://pay?pa=${encodeURIComponent(o.farmer_upi)}&pn=${encodeURIComponent(o.farmer_name)}&am=${o.total}&cu=INR&tn=${encodeURIComponent(`AGRIVERSE order ${o.id}`)}`;
        const payable = ['accepted', 'shipped', 'delivered'].includes(o.status);
        return (
          <article key={o.id} className="card space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <div><b>#{o.id} · {o.item_name}</b> <span className="badge">{o.status}</span>
                <p className="text-sm text-stone-600">{o.quantity} {o.unit} × {inr(o.unit_price)} = <b>{inr(o.total)}</b> · {day(o.created_at)}</p>
                <p className="text-sm">{selling ? `Buyer: ${o.buyer_name} (${o.buyer_mobile || '—'})` : `Farmer: ${o.farmer_name} (${o.farmer_mobile || '—'})`} · Deliver to: {o.address}</p></div>
              <p className="text-sm">Payment: <b>{o.pay_status ? `${o.pay_status} (${o.pay_method}${o.pay_reference ? `, ${o.pay_reference}` : ''})` : 'not reported'}</b></p>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              {selling && o.status === 'pending' && <><button className="btn btn-sm" onClick={() => run(`/orders/${o.id}`, 'PATCH', { status: 'accepted' })}>Accept</button><button className="btn-light btn-sm" onClick={() => run(`/orders/${o.id}`, 'PATCH', { status: 'rejected' })}>Reject</button></>}
              {selling && o.status === 'accepted' && <button className="btn btn-sm" onClick={() => run(`/orders/${o.id}`, 'PATCH', { status: 'shipped' })}>Mark shipped</button>}
              {!selling && o.status === 'shipped' && <button className="btn btn-sm" onClick={() => run(`/orders/${o.id}`, 'PATCH', { status: 'delivered' })}>Confirm received</button>}
              {!selling && o.status === 'pending' && <button className="btn-light btn-sm" onClick={() => run(`/orders/${o.id}`, 'PATCH', { status: 'cancelled' })}>Cancel order</button>}
              {selling && o.pay_status && o.pay_status !== 'confirmed' && <><button className="btn btn-sm" onClick={() => confirm('Have you checked that the money arrived?') && run(`/orders/${o.id}/payment`, 'PATCH', { status: 'confirmed' })}>Money received</button><button className="btn-light btn-sm" onClick={() => run(`/orders/${o.id}/payment`, 'PATCH', { status: 'disputed' })}>Not received</button></>}
              {upi && payable && o.pay_status !== 'confirmed' && <a className="btn btn-sm" href={upi}>Pay by UPI app</a>}
              {!selling && payable && o.pay_status !== 'confirmed' && <button className="btn-light btn-sm" onClick={() => setOpen(open === `p${o.id}` ? '' : `p${o.id}`)}>Report payment</button>}
              {!selling && o.status === 'delivered' && !o.review_rating && <button className="btn-light btn-sm" onClick={() => setOpen(open === `r${o.id}` ? '' : `r${o.id}`)}>Write review</button>}
            </div>
            {open === `p${o.id}` && <Form submit="Save payment" fields={[{ name: 'method', label: 'Method', options: ['upi', 'bank', 'cash'] }, { name: 'reference', label: 'Transaction reference (not needed for cash)' }]}
              onSubmit={async (v) => { await api(`/orders/${o.id}/payment`, 'POST', v); setOpen(''); reload(); }} />}
            {open === `r${o.id}` && <Form submit="Post review" fields={[{ name: 'rating', label: 'Rating', options: ['5', '4', '3', '2', '1'] }, { name: 'comment', label: 'Comment' }]}
              onSubmit={async (v) => { await api(`/orders/${o.id}/review`, 'POST', v); setOpen(''); reload(); }} />}
          </article>
        );
      })}
      <Note>Money moves directly between buyer and farmer (UPI, bank or cash). AGRIVERSE records it but does not hold or verify funds.</Note>
      {(enq.data?.length ?? 0) > 0 && (
        <section className="no-print space-y-3"><h2 className="text-xl font-bold">Messages about products</h2>
          {enq.data!.map((e) => (
            <div key={e.id} className="card"><b>{e.product_name}</b> <span className="text-sm text-stone-500">{e.buyer_name} {e.buyer_mobile}</span><p>{e.message}</p>
              {e.reply ? <p className="mt-2 rounded-lg bg-leaf-50 p-2">↳ {e.reply}</p> : e.farmer_id === user!.id && <Form submit="Reply" fields={[{ name: 'reply', label: 'Reply', required: true, wide: true }]} onSubmit={async (v) => { await api(`/enquiries/${e.id}`, 'PATCH', v); enq.reload(); }} />}</div>
          ))}</section>
      )}
    </Page>
  );
}

export function Auction() {
  const { user } = useApp();
  const { data, error, loading, reload } = useLoad<any[]>('/auctions');
  return (
    <section className="space-y-4">
      {user?.role === 'farmer' && (
        <div className="card"><h3 className="mb-3 text-lg font-semibold">Start an auction</h3>
          <Form submit="Open auction" fields={[{ name: 'title', label: 'Crop / lot', required: true }, { name: 'quantity', label: 'Quantity', type: 'number', required: true }, { name: 'unit', label: 'Unit', options: ['quintal', 'kg', 'tonne'] }, { name: 'start_price', label: 'Starting price per unit (₹)', type: 'number', required: true }, { name: 'district', label: 'District', required: true, value: user.district }, { name: 'hours', label: 'Runs for (hours)', type: 'number', required: true, value: 24 }]}
            onSubmit={async (v) => { await api('/auctions', 'POST', v); reload(); }} /></div>
      )}
      {!user && <NeedSignIn what="sell or bid" />}
      <State loading={loading} error={error} />
      {data?.length === 0 && <Empty>No auctions yet.</Empty>}
      <div className="grid gap-3 md:grid-cols-2">
        {data?.map((a) => (
          <article key={a.id} className="card">
            <div className="flex justify-between"><h3 className="font-semibold">{a.title}</h3><span className="badge">{a.status}</span></div>
            <p className="text-sm text-stone-600">{a.quantity} {a.unit} · {a.district} · {a.farmer_name}</p>
            <p className="my-1 text-xl font-bold text-leaf-800">{inr(a.top_bid ?? a.start_price)} / {a.unit}</p>
            <p className="text-sm">{a.bid_count} bid(s) · {a.status === 'open' ? 'ends' : 'ended'} {new Date(a.ends_at).toLocaleString('en-IN')}</p>
            {a.status === 'open' && user?.role === 'buyer' && <Form submit="Place bid" fields={[{ name: 'amount', label: `Your price per ${a.unit} (₹)`, type: 'number', required: true, wide: true }]}
              onSubmit={async (v) => { await api(`/auctions/${a.id}/bids`, 'POST', v); reload(); return 'Bid placed. A winning bid is a commitment to buy.'; }} />}
            {a.status === 'open' && user?.id === a.farmer_id && a.bid_count === 0 && <button className="btn-light btn-sm mt-2" onClick={() => api(`/auctions/${a.id}`, 'DELETE').then(reload)}>Cancel auction</button>}
          </article>
        ))}
      </div>
    </section>
  );
}
