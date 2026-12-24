import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Info, TriangleAlert, CircleAlert, CircleCheck, Inbox, type LucideIcon } from 'lucide-react';
import { useApp } from '../lib/app';
import { PHOTOS, type PhotoKey } from '../data/photos';

const TONES = {
  info: ['border-sky-200 bg-sky-50 text-sky-900', Info], warn: ['border-amber-300 bg-amber-50 text-amber-900', TriangleAlert],
  error: ['border-red-200 bg-red-50 text-red-800', CircleAlert], ok: ['border-leaf-200 bg-leaf-50 text-leaf-800', CircleCheck],
} as const;

export function Note({ children, tone = 'info' }: { children: ReactNode; tone?: keyof typeof TONES }) {
  const [cls, Icon] = TONES[tone];
  return <div role={tone === 'error' ? 'alert' : 'status'} className={`flex gap-3 rounded-xl border px-4 py-3 text-sm ${cls}`}><Icon size={18} className="mt-0.5 shrink-0" aria-hidden /><div>{children}</div></div>;
}

export const Empty = ({ children, icon: Icon = Inbox }: { children: ReactNode; icon?: LucideIcon }) => (
  <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-stone-300 bg-white/60 px-6 py-8 text-center text-stone-500"><span className="icon-tile"><Icon size={20} aria-hidden /></span><p className="max-w-sm text-sm">{children}</p></div>
);

export function State({ loading, error }: { loading?: boolean; error?: string }) {
  const { tr } = useApp();
  if (error) return <Note tone="error">{tr(error)}</Note>;
  if (loading) return <div role="status" className="space-y-3 py-2"><span className="sr-only">{tr('Loading…')}</span>{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-stone-200/60" />)}</div>;
  return null;
}

export const Page = ({ title, sub, actions, icon: Icon, photo, children }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; icon?: LucideIcon; photo?: PhotoKey; children: ReactNode }) => {
  const { tr } = useApp();
  const text = (x: ReactNode) => (typeof x === 'string' ? tr(x) : x);
  return (
  <div className="wrap space-y-6 py-6 sm:py-8">
    <div className={`relative isolate overflow-hidden rounded-3xl ${photo ? 'bg-leaf-900 p-5 text-white sm:p-8' : ''}`}>
      {photo && <><Photo name={photo} className="absolute inset-0 -z-20 h-full w-full" /><div className="absolute inset-0 -z-10 bg-gradient-to-r from-leaf-900/95 via-leaf-900/80 to-leaf-900/35" /></>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-4">
          {Icon && <span className={`icon-tile !size-12 max-sm:hidden ${photo ? '!bg-sprout !text-leaf-900' : ''}`}><Icon size={24} aria-hidden /></span>}
          <div><h1 className={`text-2xl font-bold sm:text-3xl ${photo ? 'text-white' : 'text-leaf-900'}`}>{text(title)}</h1>{sub && <p className={`mt-1.5 max-w-2xl ${photo ? 'text-leaf-100' : 'text-stone-600'}`}>{text(sub)}</p>}</div>
        </div>
        {actions}
      </div>
    </div>
    {children}
  </div>
  );
};

export function NeedSignIn({ what = 'use this' }: { what?: string }) {
  const { tr, lang } = useApp();
  const signIn = <Link to="/signin" className="font-semibold underline">{tr('Sign in')}</Link>;
  const signUp = <Link to="/signup" className="font-semibold underline">{tr('create a free account')}</Link>;
  // Tamil puts the purpose first.
  return lang === 'ta'
    ? <Note>{tr(what)}, {signIn} {tr('or')} {signUp}.</Note>
    : <Note>{signIn} or {signUp} to {what}.</Note>;
}

export function Photo({ name, className = '', eager }: { name: PhotoKey; className?: string; eager?: boolean }) {
  const { lowData } = useApp();
  const [broken, setBroken] = useState(false);
  const p = PHOTOS[name];
  if (lowData || broken) return <div role="img" aria-label={p.alt} className={`bg-gradient-to-br from-leaf-700 to-leaf-900 ${className}`} />;
  return <img src={p.src} alt={p.alt} decoding="async" loading={eager ? 'eager' : 'lazy'} onError={() => setBroken(true)} className={`object-cover ${className}`} />;
}

export type Field = { name: string; label: string; type?: string; options?: (string | [string, string])[]; required?: boolean; value?: string | number; wide?: boolean; hint?: string };

// One form component used everywhere: collects values, shows server errors, resets on success.
export function Form({ fields, submit, onSubmit, children, reset = true }: { fields: Field[]; submit: string; reset?: boolean; children?: ReactNode; onSubmit: (values: Record<string, string>, form: FormData) => Promise<unknown> }) {
  const { tr } = useApp();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const fd = new FormData(el);
    setBusy(true); setMsg(null);
    try {
      const out = await onSubmit(Object.fromEntries(fd) as Record<string, string>, fd);
      if (reset) el.reset();
      if (typeof out === 'string') setMsg({ tone: 'ok', text: out });
    } catch (err: any) {
      setMsg({ tone: 'error', text: err.message });
    } finally { setBusy(false); }
  }
  return (
    <form onSubmit={handle} className="grid gap-3 sm:grid-cols-2">
      {fields.map((f) => {
        const common = { name: f.name, required: f.required, defaultValue: f.value ?? '', className: 'input' };
        return (
          <label key={f.name} className={f.wide || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
            <span className="label">{tr(f.label)}{f.required && ' *'}</span>
            {f.options ? (
              <select {...common} defaultValue={f.value ?? (Array.isArray(f.options[0]) ? f.options[0][0] : f.options[0])}>
                {f.options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{tr(l)}</option>; })}
              </select>
            ) : f.type === 'textarea' ? <textarea {...common} rows={3} />
              : f.type === 'file' ? <input name={f.name} type="file" required={f.required} accept="image/jpeg,image/png,image/webp" className="input" />
              : <input {...common} type={f.type || 'text'} step={f.type === 'number' ? 'any' : undefined} />}
            {f.hint && <span className="mt-1 block text-xs text-stone-500">{tr(f.hint)}</span>}
          </label>
        );
      })}
      {children}
      {msg && <div className="sm:col-span-2"><Note tone={msg.tone}>{tr(msg.text)}</Note></div>}
      <div className="sm:col-span-2"><button className="btn" disabled={busy}>{tr(busy ? 'Please wait…' : submit)}</button></div>
    </form>
  );
}
