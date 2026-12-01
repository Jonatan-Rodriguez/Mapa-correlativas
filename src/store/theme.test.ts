import { describe, expect, it } from 'vitest';
import { THEME_KEY, parseTheme, readStoredTheme, resolveTheme, saveTheme } from './theme';

const fakeStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  } as unknown as Storage;
};

const broken = {
  getItem: () => {
    throw new Error('bloqueado');
  },
  setItem: () => {
    throw new Error('bloqueado');
  },
} as unknown as Storage;

describe('tema', () => {
  it('parseTheme acepta solo light/dark', () => {
    expect(parseTheme('dark')).toBe('dark');
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('auto')).toBeNull();
    expect(parseTheme(null)).toBeNull();
  });

  it('sin elección manual respeta prefers-color-scheme', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });

  it('la elección manual gana sobre el sistema', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('guarda y lee la elección', () => {
    const s = fakeStorage();
    saveTheme(s, 'dark');
    expect(s.getItem(THEME_KEY)).toBe('dark');
    expect(readStoredTheme(s)).toBe('dark');
  });

  it('ignora valores guardados inválidos', () => {
    expect(readStoredTheme(fakeStorage({ [THEME_KEY]: 'violeta' }))).toBeNull();
  });

  it('no rompe si el almacenamiento falla o no existe', () => {
    expect(readStoredTheme(broken)).toBeNull();
    expect(() => saveTheme(broken, 'dark')).not.toThrow();
    expect(readStoredTheme(null)).toBeNull();
    expect(() => saveTheme(null, 'dark')).not.toThrow();
  });
});
