import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { api } from '../lib/api';
import { useApp } from '../lib/app';
import { CircleCheck, UserRound } from 'lucide-react';
import { LANGS } from '../lib/i18n';
import { Form, Note, Photo, Page, type Field } from '../components/ui';

export const STATES = ['Tamil Nadu', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
const ROLES: [string, string][] = [['farmer', 'Farmer'], ['buyer', 'Buyer'], ['provider', 'Agricultural service provider']];

const personal = (u?: any): Field[] => [
  { name: 'name', label: 'Full name', required: true, value: u?.name },
  { name: 'mobile', label: 'Mobile number', type: 'tel', required: true, value: u?.mobile ?? '' },
  { name: 'state', label: 'State', options: STATES, value: u?.state ?? undefined },
  { name: 'district', label: 'District', required: true, value: u?.district ?? '' },
  { name: 'village', label: 'Village', value: u?.village ?? '' },
  { name: 'language', label: 'Preferred language', options: Object.entries(LANGS), value: u?.language },
];

function Password({ name, label, auto }: { name: string; label: string; auto: string }) {
  const { tr } = useApp();
  const [show, setShow] = useState(false);
  return (
    <label className="sm:col-span-2"><span className="label">{tr(label)} *</span>
      <span className="flex gap-2"><input className="input" name={name} type={show ? 'text' : 'password'} required minLength={auto === 'new-password' ? 8 : undefined} maxLength={72} autoComplete={auto} />
        <button type="button" className="btn-light btn-sm" onClick={() => setShow(!show)} aria-pressed={show}>{tr(show ? 'Hide' : 'Show')}</button></span>
    </label>
  );
}

const Shell = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const { tr } = useApp();
  return (
  <div className="wrap grid items-start gap-8 py-8 sm:py-12 lg:grid-cols-[1fr_1.1fr]">
    <div className="relative isolate hidden min-h-[36rem] flex-col justify-end overflow-hidden rounded-3xl bg-leaf-900 p-8 text-white lg:sticky lg:top-24 lg:flex">
      <Photo name="harvest" className="absolute inset-0 -z-20 h-full w-full" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-leaf-900 via-leaf-900/40 to-transparent" />
      <p className="font-display text-3xl leading-tight font-bold">{tr('Every Farmer. Every Need. One Platform.')}</p>
      <ul className="mt-5 space-y-2.5 text-leaf-100">{['Forty tools for the whole season', 'Sell directly to buyers', 'Tamil, English and Hindi'].map((x) => <li key={x} className="flex items-center gap-2.5"><CircleCheck size={18} className="text-sprout" aria-hidden />{tr(x)}</li>)}</ul>
    </div>
    <div className="card mx-auto w-full max-w-xl !p-6 shadow-lift sm:!p-9"><h1 className="mb-6 text-2xl font-bold text-leaf-900 sm:text-3xl">{tr(title)}</h1>{children}</div>
  </div>
  );
};

function GoogleButton() {
  const { status, tr } = useApp();
  if (!status) return null;
  return status.google
    ? <a href="/api/auth/google" className="btn-light w-full"><b className="text-sky-600">G</b> {tr('Continue with Google')}</a>
    : <><button className="btn-light w-full" disabled><b>G</b> {tr('Continue with Google')}</button><p className="mt-1 text-center text-xs text-stone-500">{tr('Google Sign-In is not configured on this server yet.')}</p></>;
}

export function SignIn() {
  const { user, setUser, tr } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const from = (useLocation().state as any)?.from || '/dashboard';
  if (user) return <Navigate to={from} replace />;
  return (
    <Shell title="Sign In">
      {params.get('error') && <div className="mb-3"><Note tone="error">{tr(params.get('error') === 'google_not_configured' ? 'Google Sign-In is not configured.' : params.get('error') === 'disabled' ? 'This account has been disabled.' : 'Google sign-in failed. Please try again.')}</Note></div>}
      <Form reset={false} submit="Sign In" fields={[{ name: 'email', label: 'Email', type: 'email', required: true, wide: true }]} onSubmit={async (v) => {
        const r = await api('/auth/login', 'POST', { email: v.email, password: v.password, remember: v.remember === 'on' });
        setUser(r.user); nav(from, { replace: true });
      }}>
        <Password name="password" label="Password" auto="current-password" />
        <label className="flex items-center gap-2"><input type="checkbox" name="remember" className="size-5 accent-leaf-700" /> {tr('Remember me')}</label>
        <Link to="/forgot" className="self-center justify-self-end text-leaf-700 underline">{tr('Forgot password?')}</Link>
      </Form>
      <div className="my-4 text-center text-sm text-stone-400">{tr('or')}</div>
      <GoogleButton />
      <p className="mt-4 text-center">{tr('New here?')} <Link to="/signup" className="font-semibold text-leaf-700 underline">{tr('Create an account')}</Link></p>
    </Shell>
  );
}

export function SignUp() {
  const { user, setUser, setLang, tr } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <Shell title="Create your account">
      <Form reset={false} submit="Create account" fields={[
        ...personal(),
        { name: 'role', label: 'I am a', options: ROLES, value: params.get('role') || 'farmer' },
        { name: 'email', label: 'Email', type: 'email', required: true },
      ]} onSubmit={async (v) => {
        const r = await api('/auth/signup', 'POST', v);
        setUser(r.user); setLang(r.user.language); nav('/dashboard');
      }}>
        <Password name="password" label="Password (8+ characters)" auto="new-password" />
        <Password name="confirmPassword" label="Confirm password" auto="new-password" />
      </Form>
      <div className="my-4 text-center text-sm text-stone-400">{tr('or')}</div>
      <GoogleButton />
      <p className="mt-4 text-center">{tr('Already registered?')} <Link to="/signin" className="font-semibold text-leaf-700 underline">{tr('Sign In')}</Link></p>
    </Shell>
  );
}

export function Forgot() {
  const { status, tr } = useApp();
  return (
    <Shell title="Forgot password">
      {status && !status.email ? <Note tone="warn">{tr('Password reset email is not configured on this server. Please contact the administrator.')}</Note>
        : <Form submit="Send reset link" fields={[{ name: 'email', label: 'Email', type: 'email', required: true, wide: true }]} onSubmit={async (v) => (await api('/auth/forgot', 'POST', v)).message} />}
    </Shell>
  );
}

export function Reset() {
  const { tr } = useApp();
  const [params] = useSearchParams();
  return (
    <Shell title="Set a new password">
      <Form fields={[]} submit="Update password" onSubmit={async (v) => (await api('/auth/reset', 'POST', { token: params.get('token'), password: v.password })).message}>
        <Password name="password" label="New password" auto="new-password" />
      </Form>
      <Link to="/signin" className="mt-4 block text-leaf-700 underline">{tr('Go to Sign In')}</Link>
    </Shell>
  );
}

export function Profile() {
  const { user, setUser, setLang, t, tr } = useApp();
  const [params] = useSearchParams();
  const [farm, setFarm] = useState<any>(undefined);
  if (farm === undefined) { api('/auth/farm').then((r) => setFarm(r.farm)).catch(() => setFarm(null)); }
  const u = user!;
  return (
    <Page title={t('profile')} sub={u.email} icon={UserRound}>
      {params.get('complete') && !u.mobile && <Note>{tr('Welcome! Please complete your details and choose your role.')}</Note>}
      <div className="card"><h2 className="mb-3 text-xl font-bold">{tr('Your details')}</h2>
        <Form reset={false} submit={t('save')} fields={[...personal(u), ...(!u.mobile && u.role !== 'admin' ? [{ name: 'role', label: 'I am a', options: ROLES, value: u.role }] : [])]}
          onSubmit={async (v) => { const r = await api('/auth/me', 'PUT', v); setUser(r.user); setLang(r.user.language); return 'Saved.'; }} /></div>
      {u.role === 'farmer' && farm !== undefined && (
        <div className="card"><h2 className="mb-3 text-xl font-bold">{tr('Farm details')}</h2>
          <Form reset={false} submit={t('save')} fields={[
            { name: 'farm_name', label: 'Farm name', value: farm?.farm_name ?? '' },
            { name: 'area_acres', label: 'Cultivated area (acres)', type: 'number', value: farm?.area_acres ?? '' },
            { name: 'soil_type', label: 'Soil type', value: farm?.soil_type ?? '', options: [['', 'Not sure'], 'Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Clay', 'Loam'].map((x) => x as string | [string, string]) },
            { name: 'water_source', label: 'Water source', value: farm?.water_source ?? '' },
            { name: 'upi_id', label: 'UPI ID (buyers pay you here)', value: farm?.upi_id ?? '', hint: 'Shown only to buyers who have an order with you.' },
          ]} onSubmit={async (v) => { await api('/auth/farm', 'PUT', { ...v, listed_locally: v.listed === 'on' }); setFarm({ ...farm, ...v, listed_locally: v.listed === 'on' }); return 'Saved.'; }}>
            <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" name="listed" defaultChecked={farm?.listed_locally} className="size-5 accent-leaf-700" /> {tr('Let farmers in my district see my name, village and mobile number')}</label>
          </Form></div>
      )}
    </Page>
  );
}
