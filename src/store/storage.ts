import type { ProgressState } from '../engine';
import { emptyState, parseJson, serialize } from './state';

export const STORAGE_KEY = 'correlativas:v1';
export const CORRUPT_KEY = 'correlativas:v1:corrupt';
export const CAREER_KEY = 'correlativas:career';
export const HINT_KEY = 'correlativas:hint-seen';
export const MOBILE_VIEW_KEY = 'correlativas:mobile-view';
export const MAP_VIEW_SEEN_KEY = 'correlativas:map-view-seen';

export type MobileMapMode = 'anios' | 'mapa';

/** Devuelve localStorage si está disponible y funciona; si no (modo privado, bloqueado), null. */
export function getStorage(): Storage | null {
  try {
    const storage = window.localStorage;
    const probe = '__correlativas_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export interface LoadResult {
  state: ProgressState;
  /** false = la app funciona solo en memoria. */
  available: boolean;
  warning: string | null;
}

export function loadState(storage: Storage | null): LoadResult {
  if (!storage) {
    return {
      state: emptyState(),
      available: false,
      warning:
        'No se pudo acceder al almacenamiento del navegador. Tu progreso no se va a guardar al cerrar la página: exportalo para no perderlo.',
    };
  }

  let text: string | null;
  try {
    text = storage.getItem(STORAGE_KEY);
  } catch {
    return loadState(null);
  }
  if (text === null) return { state: emptyState(), available: true, warning: null };

  const parsed = parseJson(text);
  if (parsed.ok) return { state: parsed.state, available: true, warning: null };

  // Datos guardados ilegibles: se empieza de cero pero se conserva una copia por si sirve para recuperarlos.
  try {
    storage.setItem(CORRUPT_KEY, text);
  } catch {
    /* sin espacio: no pasa nada */
  }
  return {
    state: emptyState(),
    available: true,
    warning: 'El progreso guardado estaba dañado y no se pudo leer, así que se empezó de cero.',
  };
}

/** Devuelve false si no se pudo guardar (cuota llena, almacenamiento bloqueado). */
export function saveState(storage: Storage | null, state: ProgressState): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, serialize(state));
    return true;
  } catch {
    return false;
  }
}

export function loadCareerId(storage: Storage | null): string | null {
  try {
    return storage ? storage.getItem(CAREER_KEY) : null;
  } catch {
    return null;
  }
}

export function saveCareerId(storage: Storage | null, id: string): void {
  try {
    storage?.setItem(CAREER_KEY, id);
  } catch {
    /* no crítico */
  }
}

export function loadHintSeen(storage: Storage | null): boolean {
  try {
    return storage?.getItem(HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveHintSeen(storage: Storage | null): void {
  try {
    storage?.setItem(HINT_KEY, '1');
  } catch {
    /* no crítico */
  }
}

export function parseMobileMapMode(value: unknown): MobileMapMode {
  return value === 'mapa' ? 'mapa' : 'anios';
}

export function loadMobileMapMode(storage: Storage | null): MobileMapMode {
  try {
    return parseMobileMapMode(storage?.getItem(MOBILE_VIEW_KEY));
  } catch {
    return 'anios';
  }
}

export function saveMobileMapMode(storage: Storage | null, mode: MobileMapMode): void {
  try {
    storage?.setItem(MOBILE_VIEW_KEY, mode);
  } catch {
    /* no crítico */
  }
}

/** ¿El usuario ya abrió alguna vez el modo "Mapa de rutas" en mobile? (oculta el punto "Nuevo"). */
export function loadMapViewSeen(storage: Storage | null): boolean {
  try {
    return storage?.getItem(MAP_VIEW_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMapViewSeen(storage: Storage | null): void {
  try {
    storage?.setItem(MAP_VIEW_SEEN_KEY, '1');
  } catch {
    /* no crítico */
  }
}
