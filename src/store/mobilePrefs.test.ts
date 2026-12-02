import { describe, expect, it } from 'vitest';
import {
  MAP_VIEW_SEEN_KEY,
  MOBILE_VIEW_KEY,
  loadMapViewSeen,
  loadMobileMapMode,
  parseMobileMapMode,
  saveMapViewSeen,
  saveMobileMapMode,
} from './storage';

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    raw: map,
  };
}

const brokenStorage = {
  getItem: () => {
    throw new Error('almacenamiento bloqueado');
  },
  setItem: () => {
    throw new Error('cuota agotada');
  },
} as unknown as Storage;

describe('preferencia de vista mobile (correlativas:mobile-view)', () => {
  it('predetermina en "anios" cuando no hay valor guardado o es inválido', () => {
    expect(parseMobileMapMode(null)).toBe('anios');
    expect(parseMobileMapMode(undefined)).toBe('anios');
    expect(parseMobileMapMode('cualquier-cosa')).toBe('anios');
    expect(loadMobileMapMode(memoryStorage() as unknown as Storage)).toBe('anios');
    expect(
      loadMobileMapMode(memoryStorage({ [MOBILE_VIEW_KEY]: 'invalido' }) as unknown as Storage),
    ).toBe('anios');
  });

  it('guarda y recupera "mapa" y "anios" bajo la clave correlativas:mobile-view', () => {
    const mem = memoryStorage();
    const s = mem as unknown as Storage;

    saveMobileMapMode(s, 'mapa');
    expect(mem.raw.get(MOBILE_VIEW_KEY)).toBe('mapa');
    expect(loadMobileMapMode(s)).toBe('mapa');

    saveMobileMapMode(s, 'anios');
    expect(mem.raw.get(MOBILE_VIEW_KEY)).toBe('anios');
    expect(loadMobileMapMode(s)).toBe('anios');
  });

  it('funciona sin fallar cuando localStorage no está disponible (null) o lanza error', () => {
    expect(loadMobileMapMode(null)).toBe('anios');
    expect(loadMobileMapMode(brokenStorage)).toBe('anios');
    expect(() => saveMobileMapMode(null, 'mapa')).not.toThrow();
    expect(() => saveMobileMapMode(brokenStorage, 'mapa')).not.toThrow();
  });
});

describe('indicador "Nuevo" de la vista Mapa de rutas (correlativas:map-view-seen)', () => {
  it('inicia en false y recuerda cuando el usuario la usa por primera vez', () => {
    const mem = memoryStorage();
    const s = mem as unknown as Storage;

    expect(loadMapViewSeen(s)).toBe(false);
    saveMapViewSeen(s);
    expect(mem.raw.get(MAP_VIEW_SEEN_KEY)).toBe('1');
    expect(loadMapViewSeen(s)).toBe(true);
  });

  it('ignora valores inválidos en localStorage', () => {
    expect(loadMapViewSeen(memoryStorage({ [MAP_VIEW_SEEN_KEY]: 'otro' }) as unknown as Storage)).toBe(false);
  });

  it('no lanza error cuando localStorage es null o está bloqueado', () => {
    expect(loadMapViewSeen(null)).toBe(false);
    expect(loadMapViewSeen(brokenStorage)).toBe(false);
    expect(() => saveMapViewSeen(null)).not.toThrow();
    expect(() => saveMapViewSeen(brokenStorage)).not.toThrow();
  });
});
