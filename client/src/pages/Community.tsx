import { useState } from 'react';
import { Users, MessageCircle, Plus, BadgeCheck } from 'lucide-react';
import { api, day } from '../lib/api';
import { useApp } from '../lib/app';
import { useLoad } from '../lib/useLoad';
import { Page, Form, State, Empty, NeedSignIn, Note } from '../components/ui';

const TABS: [string, string][] = [['', 'All'], ['discussion', 'Forum'], ['question', 'Questions'], ['expert', 'Expert consultation'], ['announcement', 'Announcements'], ['story', 'Success stories'], ['resource', 'Knowledge'], ['local', 'Local farmers']];

function Thread({ p, onDelete }: { p: any; onDelete: () => void }) {
  const { user } = useApp();
  const [open, setOpen] = useState(false);
  const replies = useLoad<any[]>(open ? `/posts/${p.id}/replies` : null);
  return (
    <article className="card">
      <div className="flex flex-wrap items-center gap-2"><span className="badge">{p.type}</span><h3 className="font-semibold">{p.title}</h3></div>
      <p className="text-xs text-stone-500">{p.author}{p.expert && <span className="ml-1 font-semibold text-leaf-700"><BadgeCheck size={13} className="inline" aria-hidden /> verified expert</span>}, {p.district}, {day(p.created_at)}</p>
      <p className="mt-2 whitespace-pre-wrap">{p.body}</p>
      <div className="mt-3 flex gap-2">
        <button className="btn-light btn-sm" onClick={() => setOpen(!open)}><MessageCircle size={16} aria-hidden />{p.reply_count} replies</button>
        {user && (user.id === p.user_id || user.role === 'admin') && <button className="btn-light btn-sm" onClick={() => confirm('Delete this post?') && api(`/posts/${p.id}`, 'DELETE').then(onDelete)}>Delete</button>}
      </div>
      {open && (
        <div className="mt-3 space-y-2 border-t border-stone-100 pt-3">
          <State loading={replies.loading} error={replies.error} />
          {replies.data?.map((r) => <div key={r.id} className={`rounded-lg p-2 ${r.expert ? 'bg-leaf-100' : 'bg-soil-50'}`}><b className="text-sm">{r.author}{r.expert && ' (expert)'}</b><p className="whitespace-pre-wrap">{r.body}</p></div>)}
          {user ? <Form submit="Reply" fields={[{ name: 'body', label: 'Your reply', type: 'textarea', required: true }]} onSubmit={async (v) => { await api(`/posts/${p.id}/replies`, 'POST', v); replies.reload(); }} /> : <NeedSignIn what="reply" />}
        </div>
      )}
    </article>
  );
}

function Neighbours() {
  const { data, error, loading } = useLoad<any[]>('/neighbours');
  return (
    <>
      <Note>Farmers in your district who chose to be listed. Turn on your own listing in Profile → Farm details.</Note>
      <State loading={loading} error={error} />
      {data?.length === 0 && <Empty>No farmers from your district are listed yet.</Empty>}
      <div className="grid gap-3 sm:grid-cols-3">{data?.map((n, i) => <div key={i} className="card"><b>{n.name}</b><p className="text-sm">{n.village}, {n.district}</p><a className="text-leaf-700 underline" href={`tel:${n.mobile}`}>{n.mobile}</a></div>)}</div>
    </>
  );
}

export default function Community() {
  const { user, t } = useApp();
  const [tab, setTab] = useState('');
  const { data, error, loading, reload } = useLoad<any[]>(tab === 'local' ? null : `/posts${tab ? `?type=${tab}` : ''}`);
  const types = TABS.slice(1, -1).filter(([v]) => v !== 'announcement' || user?.role === 'admin');
  return (
    <Page title={t('community')} sub="Discuss, ask questions, consult experts and share what worked." icon={Users} photo="rice">
      <div className="seg">{TABS.map(([v, l]) => <button key={v} onClick={() => setTab(v)} className={`shrink-0 ${tab === v ? 'btn btn-sm' : 'btn-light btn-sm'}`}>{l}</button>)}</div>
      {tab === 'local' ? (user?.role === 'farmer' ? <Neighbours /> : <Note>Local connections are available to farmer accounts.</Note>) : (
        <>
          {tab === 'expert' && <Note>Replies from experts verified by the administrator are marked as experts.</Note>}
          {user ? (
            <details className="card"><summary className="flex cursor-pointer items-center gap-2 font-bold text-leaf-800"><Plus size={18} aria-hidden />New post</summary>
              <div className="mt-3"><Form key={tab} submit="Post" fields={[{ name: 'type', label: 'Type', options: types, value: types.some(([v]) => v === tab) ? tab : 'discussion' }, { name: 'title', label: 'Title', required: true }, { name: 'body', label: 'Details', type: 'textarea', required: true }]}
                onSubmit={async (v) => { await api('/posts', 'POST', v); reload(); return 'Posted.'; }} /></div></details>
          ) : <NeedSignIn what="post" />}
          <State loading={loading} error={error} />
          {data?.length === 0 && <Empty>Nothing here yet. Start the conversation.</Empty>}
          {data?.map((p) => <Thread key={p.id} p={p} onDelete={reload} />)}
        </>
      )}
    </Page>
  );
}
