import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import { TA } from './ta';
import { translate, type Key, type Lang } from './i18n';

export type User = { id: number; name: string; email: string; mobile?: string; role: 'farmer' | 'buyer' | 'provider' | 'admin'; state?: string; district?: string; village?: string; language: Lang; expert?: boolean };
type Status = { ai: boolean; prices: boolean; google: boolean; email: boolean };

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

type Ctx = {
  user: User | null; setUser: (u: User | null) => void; ready: boolean; status: Status | null;
  lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string; tr: (text: string) => string;
  lowData: boolean; setLowData: (v: boolean) => void;
};
const C = createContext<Ctx>(null!);
export const useApp = () => useContext(C);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [lang, setLangState] = useState<Lang>((store.get('lang') as Lang) || 'en');
  const [lowData, setLow] = useState(store.get('lowData') === '1' || Boolean((navigator as any).connection?.saveData));

  const setLang = useCallback((l: Lang) => { setLangState(l); store.set('lang', l); document.documentElement.lang = l; }, []);
  const setUser = useCallback((u: User | null) => { setUserState(u); if (u && !store.get('lang')) setLang(u.language); }, [setLang]);
  const setLowData = (v: boolean) => { setLow(v); store.set('lowData', v ? '1' : '0'); };

  useEffect(() => {
    api('/auth/me').then((r) => setUser(r.user)).catch(() => {}).finally(() => setReady(true));
    api('/status').then(setStatus).catch(() => {});
  }, [setUser]);

  return <C.Provider value={{ user, setUser, ready, status, lang, setLang, t: (k) => translate(lang, k), tr: (s) => (lang === 'ta' && Object.hasOwn(TA, s) ? TA[s] : s), lowData, setLowData }}>{children}</C.Provider>;
}
