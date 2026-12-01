import { describe, expect, it } from 'vitest';
import { HINT_KEY, loadHintSeen, saveHintSeen } from './storage';

describe('hint de primera interacción', () => {
  it('arranca en false y recuerda cuando se marca visto', () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    } as unknown as Storage;

    expect(loadHintSeen(storage)).toBe(false);
    saveHintSeen(storage);
    expect(map.get(HINT_KEY)).toBe('1');
    expect(loadHintSeen(storage)).toBe(true);
  });

  it('no falla si localStorage es null o lanza excepción', () => {
    const broken = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    } as unknown as Storage;

    expect(loadHintSeen(null)).toBe(false);
    expect(loadHintSeen(broken)).toBe(false);
    expect(() => saveHintSeen(null)).not.toThrow();
    expect(() => saveHintSeen(broken)).not.toThrow();
  });
});
