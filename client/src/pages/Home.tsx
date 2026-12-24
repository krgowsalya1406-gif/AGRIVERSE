import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { farm3d } from '../lib/farm3d.js';
import { api } from '../lib/api';
import { useApp } from '../lib/app';
import { Form } from '../components/ui';
import { GoogleButton } from './Auth';

const STAGES = [['Ploughing', 'உழவு'], ['Growing', 'வளர்ப்பு'], ['Harvest', 'அறுவடை']];
const STAGE_MS = [0, 5000, 10_000];
const INTRO_MS = 15_000;

// Full-screen 3D farm for fifteen seconds, then a sign-in pop-up (or the dashboard if already signed in).
export default function Home() {
  const { user, ready, setUser, lang, lowData, t } = useApp();
  const nav = useNavigate();
  const canvas = useRef<HTMLCanvasElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [stage, setStage] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const still = lowData || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene = farm3d(canvas.current!, { still });
    const timers = STAGE_MS.map((ms, n) => window.setTimeout(() => { scene.setStage(n); setStage(n); }, ms));
    timers.push(window.setTimeout(() => setDone(true), INTRO_MS));
    return () => { timers.forEach(clearTimeout); scene.stop(); };
  }, [lowData]);

  useEffect(() => {
    if (!done || !ready) return;
    if (user) nav('/dashboard', { replace: true });
    else if (!dialog.current!.open) dialog.current!.showModal();
  }, [done, ready, user, nav]);

  return (
    <main className="fixed inset-0">
      <canvas ref={canvas} role="img" aria-label="A farmer ploughing a field with two bullocks" className="block h-full w-full cursor-grab" />
      <p className="pointer-events-none absolute inset-x-0 bottom-6 mx-auto w-fit rounded-full bg-leaf-900/85 px-5 py-2 font-bold text-white">{STAGES[stage][lang === 'ta' ? 1 : 0]}</p>

      <dialog ref={dialog} onCancel={(e) => e.preventDefault()} className="m-auto w-[min(26rem,92vw)] rounded-3xl p-6 shadow-lift backdrop:bg-leaf-900/50">
        <h1 className="mb-4 text-2xl font-bold text-leaf-900">{t('signin')} · AGRIVERSE</h1>
        <Form reset={false} submit={t('signin')} fields={[
          { name: 'email', label: 'Email', type: 'email', required: true, wide: true },
          { name: 'password', label: 'Password', type: 'password', required: true, wide: true },
        ]} onSubmit={async (v) => {
          const r = await api('/auth/login', 'POST', { email: v.email, password: v.password });
          setUser(r.user);
        }} />
        <div className="my-4 text-center text-sm text-stone-400">or</div>
        <GoogleButton />
        <p className="mt-4 text-center">New here? <Link to="/signup" className="font-semibold text-leaf-700 underline">Create an account</Link></p>
        <p className="mt-2 text-center text-sm"><Link to="/forgot" className="text-leaf-700 underline">Forgot password?</Link></p>
      </dialog>
    </main>
  );
}
