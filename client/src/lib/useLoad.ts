import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

export function useLoad<T = any>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(url));
  const latest = useRef(0);
  const reload = useCallback(() => {
    const n = ++latest.current;
    if (!url) { setData(null); setLoading(false); return; }
    setLoading(true);
    setError('');
    api<T>(url)
      .then((d) => n === latest.current && setData(d))
      .catch((e) => { if (n === latest.current) { setError(e.message); setData(null); } })
      .finally(() => n === latest.current && setLoading(false));
  }, [url]);
  useEffect(() => { setData(null); reload(); }, [reload]);
  return { data, error, loading, reload };
}
