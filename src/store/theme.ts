export const THEME_KEY = 'correlativas:theme';
export type Theme = 'light' | 'dark';

export function parseTheme(value: unknown): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/** La elección manual gana; si no hay, se respeta prefers-color-scheme. */
export function resolveTheme(stored: Theme | null, systemPrefersDark: boolean): Theme {
  return stored ?? (systemPrefersDark ? 'dark' : 'light');
}

export function readStoredTheme(storage: Storage | null): Theme | null {
  try {
    return storage ? parseTheme(storage.getItem(THEME_KEY)) : null;
  } catch {
    return null;
  }
}

export function saveTheme(storage: Storage | null, theme: Theme): void {
  try {
    storage?.setItem(THEME_KEY, theme);
  } catch {
    /* no crítico: el tema vale para esta sesión */
  }
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#070b16' : '#f6f8fb');
}
