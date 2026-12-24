import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles, Mic, Volume2 } from 'lucide-react';
import { AI_ICONS } from '../components/icons';
import { api } from '../lib/api';
import { useApp } from '../lib/app';
import { canListen, listen, speak } from '../lib/voice';
import { LANGS, type Lang } from '../lib/i18n';
import { Page, Note, NeedSignIn } from '../components/ui';

export const AI_TOOLS: [id: string, icon: string, name: string, prompt: string, photo?: boolean][] = [
  ['chat', '💬', 'AI Farming Chatbot', 'Ask any farming question'],
  ['plant-doctor', '🩺', 'AI Plant Doctor', 'Describe what is wrong with the plant', true],
  ['disease', '🔬', 'Crop Disease Detection', 'Crop name and what you noticed', true],
  ['pest', '🐛', 'Pest Detection', 'Crop name and what you noticed', true],
  ['weed', '🌿', 'Weed Identification', 'Which crop is it growing in?', true],
  ['soil', '🪨', 'Soil Analysis Assistant', 'Enter your soil test values (pH, N, P, K, organic carbon)'],
  ['crop', '🌱', 'Smart Crop Recommendation', 'Season, water availability, soil type, budget'],
  ['fertilizer', '🧪', 'Fertilizer Recommendation', 'Crop, stage and soil test values'],
  ['yield', '⚖️', 'Crop Yield Prediction', 'Crop, variety, area, sowing date, condition'],
  ['profit', '💰', 'Profit Prediction', 'Crop, area, costs and the price you expect'],
  ['weather', '⛅', 'Weather-Based Advisor', 'What work are you planning this week?'],
  ['irrigation', '💧', 'Irrigation Recommendation', 'Crop, stage, soil, irrigation method'],
  ['harvest', '🧺', 'Harvest Time Prediction', 'Crop, variety, sowing date, what it looks like now'],
  ['planner', '🗓️', 'Smart Farming Planner', 'Crop, area and start date'],
];

export default function AI() {
  const { user, status, lang, t } = useApp();
  const [params, setParams] = useSearchParams();
  const tool = AI_TOOLS.find((x) => x[0] === params.get('tool')) ?? AI_TOOLS[0];
  const [question, setQuestion] = useState('');
  const [replyLang, setReplyLang] = useState<Lang>(lang);
  const [log, setLog] = useState<{ q: string; a: string; tool: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [hearing, setHearing] = useState(false);

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get('image') as File | null;
    if (file && !file.size) fd.delete('image');
    fd.set('question', question);
    fd.set('language', replyLang);
    setBusy(true); setError('');
    try {
      if ((file?.size ?? 0) > 4 * 1024 * 1024) throw new Error('Photo must be under 4 MB');
      if (['weather', 'irrigation'].includes(tool[0]) && user?.district) {
        const w = await api(`/weather?place=${encodeURIComponent(user.district)}`).catch(() => null);
        if (w) fd.set('forecast', JSON.stringify(w.daily).slice(0, 2000));
      }
      const { answer } = await api(`/ai/${tool[0]}`, 'POST', fd);
      setLog((l) => [{ q: question, a: answer, tool: tool[2] }, ...l]);
      setQuestion(''); form.reset();
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <Page title={t('ai')} icon={Sparkles} sub="Advice from an AI model. It can be wrong: confirm important decisions with your agriculture officer or Krishi Vigyan Kendra.">
      {status && !status.ai && <Note tone="warn"><b>AI is not configured on this server yet.</b> No analysis will be shown until the administrator adds an API key (ANTHROPIC_API_KEY). The calculators in each module work without it.</Note>}
      {!user && <NeedSignIn what="use the AI tools" />}
      <div className="grid gap-5 xl:grid-cols-[17rem_1fr]">
        <nav className="flex gap-2 overflow-x-auto pb-2 xl:flex-col" aria-label="AI tools">
          {AI_TOOLS.map(([id, , name]) => { const Icon = AI_ICONS[id]; return (
            <button key={id} onClick={() => { setParams({ tool: id }); setError(''); }} className={`flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-left text-sm font-semibold ${id === tool[0] ? 'border-leaf-700 bg-leaf-700 text-white' : 'border-stone-200 bg-white hover:border-leaf-500'}`}><Icon size={18} className="shrink-0" aria-hidden />{name}</button>
          ); })}
        </nav>
        <div className="space-y-4">
          <form key={tool[0]} onSubmit={send} className="card space-y-3">
            <h2 className="text-xl font-bold">{tool[2]}</h2>
            {tool[4] && <label className="block"><span className="label">Photo * (opens camera on phones)</span><input type="file" name="image" accept="image/jpeg,image/png,image/webp" required className="input" /></label>}
            <label className="block"><span className="label">{tool[3]}</span><textarea className="input" rows={4} required maxLength={3000} value={question} onChange={(e) => setQuestion(e.target.value)} /></label>
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn" disabled={busy || !user || !status?.ai}>{busy ? 'Thinking…' : t('ask')}</button>
              {canListen() && <button type="button" className="btn-light" disabled={hearing} onClick={() => { setHearing(true); setError(''); listen(replyLang, (x) => setQuestion((v) => `${v} ${x}`.trim()), (er) => { setHearing(false); if (er) setError(er); }); }}><Mic size={18} aria-hidden />{hearing ? '…' : LANGS[replyLang]}</button>}
              <label className="ml-auto flex items-center gap-2 text-sm">Language<select className="input !w-auto" value={replyLang} onChange={(e) => setReplyLang(e.target.value as Lang)}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            </div>
            {!canListen() && <p className="text-xs text-stone-500">Voice input needs a browser with speech recognition, such as Chrome.</p>}
          </form>
          {error && <Note tone="error">{error}</Note>}
          {log.map((m, i) => (
            <article key={log.length - i} className="card">
              <p className="text-sm text-stone-500">{m.tool}: {m.q}</p>
              <p className="mt-2 whitespace-pre-wrap">{m.a}</p>
              <div className="mt-3 flex gap-2"><button className="btn-light btn-sm" onClick={() => speak(m.a, replyLang)}><Volume2 size={16} aria-hidden />Read aloud</button><button className="btn-light btn-sm" onClick={() => speechSynthesis?.cancel()}>Stop</button></div>
            </article>
          ))}
        </div>
      </div>
    </Page>
  );
}
