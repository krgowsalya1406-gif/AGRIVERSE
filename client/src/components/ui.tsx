import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app';
import { PHOTOS, type PhotoKey } from '../data/photos';

export const Note = ({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' | 'error' | 'ok' }) => (
  <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${{
    info: 'border-sky-200 bg-sky-50 text-sky-900', warn: 'border-amber-300 bg-amber-50 text-amber-900',
    error: 'border-red-200 bg-red-50 text-red-800', ok: 'border-leaf-200 bg-leaf-50 text-leaf-800',
  }[tone]}`}>{children}</div>
);

export const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-stone-500">{children}</p>;

export function State({ loading, error }: { loading?: boolean; error?: string }) {
  if (error) return <Note tone="error">{error}</Note>;
  if (loading) return <p className="animate-pulse py-6 text-center text-stone-500">Loading…</p>;
  return null;
}

export const Page = ({ title, sub, actions, children }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode }) => (
  <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-3xl font-bold text-leaf-900">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-stone-600">{sub}</p>}</div>
      {actions}
    </div>
    {children}
  </div>
);

export function NeedSignIn({ what = 'use this' }: { what?: string }) {
  return <Note><Link to="/signin" className="font-semibold underline">Sign in</Link> or <Link to="/signup" className="font-semibold underline">create a free account</Link> to {what}.</Note>;
}

export function Photo({ name, className = '', eager }: { name: PhotoKey; className?: string; eager?: boolean }) {
  const { lowData } = useApp();
  const [broken, setBroken] = useState(false);
  const p = PHOTOS[name];
  if (lowData || broken) return <div role="img" aria-label={p.alt} className={`bg-gradient-to-br from-leaf-700 to-leaf-900 ${className}`} />;
  return <img src={p.src} alt={p.alt} loading={eager ? 'eager' : 'lazy'} onError={() => setBroken(true)} className={`object-cover ${className}`} />;
}

export type Field = { name: string; label: string; type?: string; options?: (string | [string, string])[]; required?: boolean; value?: string | number; wide?: boolean; hint?: string };

// One form component used everywhere: collects values, shows server errors, resets on success.
export function Form({ fields, submit, onSubmit, children, reset = true }: { fields: Field[]; submit: string; reset?: boolean; children?: ReactNode; onSubmit: (values: Record<string, string>, form: FormData) => Promise<unknown> }) {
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
            <span className="label">{f.label}{f.required && ' *'}</span>
            {f.options ? (
              <select {...common} defaultValue={f.value ?? (Array.isArray(f.options[0]) ? f.options[0][0] : f.options[0])}>
                {f.options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option>; })}
              </select>
            ) : f.type === 'textarea' ? <textarea {...common} rows={3} />
              : f.type === 'file' ? <input name={f.name} type="file" required={f.required} accept="image/jpeg,image/png,image/webp" className="input" />
              : <input {...common} type={f.type || 'text'} step={f.type === 'number' ? 'any' : undefined} />}
            {f.hint && <span className="mt-1 block text-xs text-stone-500">{f.hint}</span>}
          </label>
        );
      })}
      {children}
      {msg && <div className="sm:col-span-2"><Note tone={msg.tone}>{msg.text}</Note></div>}
      <div className="sm:col-span-2"><button className="btn" disabled={busy}>{busy ? 'Please wait…' : submit}</button></div>
    </form>
  );
}
