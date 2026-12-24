import { SPEECH, type Lang } from './i18n';

const SR = () => (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
export const canListen = () => Boolean(SR());

export function listen(lang: Lang, onText: (t: string) => void, onEnd: (error?: string) => void) {
  const rec = new (SR())();
  rec.lang = SPEECH[lang];
  rec.onresult = (e: any) => onText(e.results[0][0].transcript);
  let error: string | undefined;
  rec.onerror = (e: any) => (error = e.error === 'not-allowed' ? 'Microphone permission was denied.' : 'Could not hear you. Try again.');
  rec.onend = () => onEnd(error);
  rec.start();
}

export function speak(text: string, lang: Lang) {
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[*#_`]/g, ''));
  u.lang = SPEECH[lang];
  speechSynthesis.speak(u);
  return true;
}

// Spoken navigation in Tamil, Hindi and English.
const ROUTES: [RegExp, string][] = [
  [/weather|rain|வானிலை|மழை|मौसम|बारिश/i, '/m/weather'],
  [/price|rate|விலை|भाव|दाम/i, '/m/prices'],
  [/disease|நோய்|रोग|बीमारी/i, '/ai?tool=disease'],
  [/market|sell|சந்தை|விற்|बाज़ार|बाजार|बेच/i, '/market'],
  [/scheme|subsidy|திட்டம்|மானியம்|योजना|सब्सिडी/i, '/m/schemes'],
  [/expense|செலவு|खर्च/i, '/m/expenses'],
  [/order|ஆர்டர்|ऑर्डर/i, '/orders'],
  [/dashboard|home|முகப்பு|பண்ணை|होम/i, '/dashboard'],
];
export const routeFor = (text: string) => ROUTES.find(([re]) => re.test(text))?.[1];
