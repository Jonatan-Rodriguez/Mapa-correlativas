import { describe, expect, it } from 'vitest';
import {
  STATE_VERSION,
  buildExport,
  emptyState,
  parseJson,
  parseState,
  serialize,
  setSlotChoice,
  setStatus,
} from './state';
import { CORRUPT_KEY, STORAGE_KEY, loadState, saveState } from './storage';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

class ThrowingStorage extends MemoryStorage {
  getItem(): string | null {
    throw new Error('bloqueado');
  }
  setItem(): void {
    throw new Error('cuota');
  }
}

describe('transiciones de estado', () => {
  it('setStatus guarda y "pendiente" elimina la entrada', () => {
    const a = setStatus(emptyState(), '1701', 'regular');
    expect(a.statuses).toEqual({ '1701': 'regular' });
    expect(setStatus(a, '1701', 'pendiente').statuses).toEqual({});
  });

  it('no muta el estado anterior', () => {
    const a = emptyState();
    setStatus(a, '1701', 'aprobada');
    expect(a.statuses).toEqual({});
  });

  it('setSlotChoice elige y quita; conserva el estado de las opciones', () => {
    let s = setStatus(emptyState(), '1850', 'aprobada');
    s = setSlotChoice(s, '1740', '1850');
    expect(s.slotChoices).toEqual({ '1740': '1850' });
    s = setSlotChoice(s, '1740', '1999');
    expect(s.slotChoices).toEqual({ '1740': '1999' });
    expect(s.statuses['1850']).toBe('aprobada');
    expect(setSlotChoice(s, '1740', null).slotChoices).toEqual({});
  });
});

describe('import: validación de forma', () => {
  const valid = { version: 1, statuses: { '1701': 'aprobada', '1700': 'regular' }, slotChoices: { '1740': '1850' } };

  it('acepta un progreso válido', () => {
    const r = parseState(valid);
    expect(r).toEqual({ ok: true, state: valid });
  });

  it('acepta el archivo exportado (con metadatos extra)', () => {
    const s = setSlotChoice(setStatus(emptyState(), '1701', 'cursando'), '1740', '1850');
    const r = parseJson(buildExport(s, new Date('2026-01-01T00:00:00Z')));
    expect(r).toEqual({ ok: true, state: s });
  });

  it('roundtrip serialize → parse', () => {
    const s = setStatus(emptyState(), '592', 'aprobada');
    expect(parseJson(serialize(s))).toEqual({ ok: true, state: s });
  });

  it.each([
    ['null', null],
    ['array', []],
    ['string', 'hola'],
    ['sin version', { statuses: {} }],
    ['version string', { version: '1', statuses: {} }],
    ['version 0', { version: 0, statuses: {} }],
    ['version decimal', { version: 1.5, statuses: {} }],
    ['sin statuses', { version: 1 }],
    ['statuses array', { version: 1, statuses: [] }],
    ['slotChoices array', { version: 1, statuses: {}, slotChoices: [] }],
  ])('rechaza forma inválida: %s', (_name, raw) => {
    expect(parseState(raw).ok).toBe(false);
  });

  it('rechaza estados inválidos y lo informa', () => {
    const r = parseState({ version: 1, statuses: { '1701': 'aprobado', '1700': 3, '1702': 'regular' } });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors).toHaveLength(2);
      expect(r.errors.join(' ')).toContain('1701');
    }
  });

  it('rechaza elecciones de slot que no son string', () => {
    expect(parseState({ version: 1, statuses: {}, slotChoices: { '1740': 5 } }).ok).toBe(false);
    expect(parseState({ version: 1, statuses: {}, slotChoices: { '1740': '' } }).ok).toBe(false);
  });

  it('rechaza versiones futuras con un mensaje claro', () => {
    const r = parseState({ version: 2, statuses: {} });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toContain('más nueva');
  });

  it('rechaza JSON roto y archivos enormes', () => {
    expect(parseJson('{no es json').ok).toBe(false);
    expect(parseJson(' '.repeat(1_000_001)).ok).toBe(false);
  });

  it('limita la cantidad de errores informados', () => {
    const statuses = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`c${i}`, 'x']));
    const r = parseState({ version: 1, statuses });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.length).toBeLessThanOrEqual(6);
  });

  it('el estado resultante usa la versión actual', () => {
    const r = parseState(valid);
    if (r.ok) expect(r.state.version).toBe(STATE_VERSION);
  });
});

describe('import: conserva códigos que la carrera actual no conoce', () => {
  it('mantiene materias desconocidas (p. ej. de Ingeniería) junto con las de la TUDS', () => {
    const r = parseState({
      version: 1,
      statuses: { '1701': 'aprobada', '9999': 'regular', 'MAT-ZZ': 'cursando' },
      slotChoices: {},
    });
    expect(r).toEqual({
      ok: true,
      state: {
        version: 1,
        statuses: { '1701': 'aprobada', '9999': 'regular', 'MAT-ZZ': 'cursando' },
        slotChoices: {},
      },
    });
  });

  it('mantiene la elección de slots y opciones desconocidos', () => {
    const r = parseState({
      version: 1,
      statuses: {},
      slotChoices: { '1740': '1850', 'slot-ingenieria': '7777', '1741': 'no-existe' },
    });
    expect(r.ok && r.state.slotChoices).toEqual({
      '1740': '1850',
      'slot-ingenieria': '7777',
      '1741': 'no-existe',
    });
  });

  it('los códigos desconocidos sobreviven un ciclo exportar → importar', () => {
    let s = setStatus(emptyState(), '9999', 'aprobada');
    s = setSlotChoice(s, 'otro-slot', '4242');
    expect(parseJson(buildExport(s))).toEqual({ ok: true, state: s });
  });

  it('una clave "__proto__" se trata como un código más, sin contaminar prototipos', () => {
    const r = parseJson('{"version":1,"statuses":{"__proto__":"regular"},"slotChoices":{}}');
    expect(r.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(r.ok ? r.state.statuses : {})).toBe(Object.prototype);
  });

  it('descarta entradas "pendiente" (equivalen a no tener progreso) sin tocar el resto', () => {
    const r = parseState({ version: 1, statuses: { '1701': 'pendiente', '9999': 'regular' } });
    expect(r.ok && r.state.statuses).toEqual({ '9999': 'regular' });
  });
});

describe('localStorage', () => {
  it('guarda y vuelve a leer', () => {
    const storage = new MemoryStorage();
    const s = setStatus(emptyState(), '1701', 'aprobada');
    expect(saveState(storage, s)).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(loadState(storage)).toEqual({ state: s, available: true, warning: null });
  });

  it('sin datos previos devuelve estado vacío sin advertencia', () => {
    expect(loadState(new MemoryStorage())).toEqual({ state: emptyState(), available: true, warning: null });
  });

  it('datos corruptos: arranca vacío, avisa y conserva una copia', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{roto');
    const r = loadState(storage);
    expect(r.state).toEqual(emptyState());
    expect(r.warning).toContain('dañado');
    expect(storage.getItem(CORRUPT_KEY)).toBe('{roto');
  });

  it('sin localStorage funciona en memoria y avisa', () => {
    const r = loadState(null);
    expect(r.available).toBe(false);
    expect(r.warning).toContain('almacenamiento');
    expect(saveState(null, emptyState())).toBe(false);
  });

  it('si leer o escribir lanza error, no rompe', () => {
    const storage = new ThrowingStorage();
    expect(loadState(storage).available).toBe(false);
    expect(saveState(storage, emptyState())).toBe(false);
  });
});
