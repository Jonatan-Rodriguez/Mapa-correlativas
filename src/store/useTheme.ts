import { useCallback, useEffect, useState } from 'react';
import { applyTheme, readStoredTheme, resolveTheme, saveTheme } from './theme';
import type { Theme } from './theme';

const QUERY = '(prefers-color-scheme: dark)';

export function useTheme(storage: Storage | null) {
  const [explicit, setExplicit] = useState<Theme | null>(() => readStoredTheme(storage));
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(QUERY).matches);

  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const theme = resolveTheme(explicit, systemDark);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setExplicit(next);
    saveTheme(storage, next);
  }, [theme, storage]);

  return { theme, toggle };
}
