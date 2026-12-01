import { describe, expect, it } from 'vitest';
import { canCursar, canRendir, getVisualState } from './rules';
import { findSubject } from './graph';
import { suggestions } from './suggestions';
import tuds from '../data/careers/tuds.json';
import type { Career, Progress, Subject } from './types';

const career = tuds as Career;
const sub = (code: string): Subject => {
  const s = findSubject(career, code);
  if (!s) throw new Error(`No existe ${code}`);
  return s;
};
const available = (p: Progress) => suggestions(career, p, {}).map((s) => s.subject.code);

describe('integración con datos reales de la TUDS', () => {
  it('1701 regular: 1704 disponible; 1706 NO (necesita también 1700 y 1703)', () => {
    const p: Progress = { '1701': 'regular' };
    expect(canCursar(sub('1704'), p)).toBe(true);
    expect(getVisualState(sub('1704'), p)).toBe('disponible');
    expect(available(p)).toContain('1704');

    expect(canCursar(sub('1706'), p)).toBe(false);
    expect(getVisualState(sub('1706'), p)).toBe('bloqueada');
    expect(available(p)).not.toContain('1706');

    // Con 1700 y 1703 también regulares, recién ahí se habilita
    expect(canCursar(sub('1706'), { ...p, '1700': 'regular' })).toBe(false);
    expect(canCursar(sub('1706'), { ...p, '1700': 'regular', '1703': 'regular' })).toBe(true);
  });

  it('1704 regular: aparecen 1709 y la opción 1739 de la optativa', () => {
    const p: Progress = { '1701': 'regular', '1704': 'regular' };
    const list = available(p);
    expect(list).toContain('1709');
    expect(list).toContain('1739');
    expect(getVisualState(sub('1709'), p)).toBe('disponible');
    expect(getVisualState(sub('1739'), p)).toBe('disponible');
  });

  it('solo 1704 regular y 1737 sin aprobar: 1718 sigue bloqueada (necesita 1738 regular)', () => {
    const p: Progress = { '1701': 'regular', '1704': 'regular' };
    expect(canCursar(sub('1718'), p)).toBe(false);
    expect(getVisualState(sub('1718'), p)).toBe('bloqueada');

    // 1738 todavía no se puede ni cursar sin 1737 regular
    expect(canCursar(sub('1738'), p)).toBe(false);
    // 1737 cursando no alcanza para habilitar 1738
    expect(canCursar(sub('1738'), { ...p, '1737': 'cursando' })).toBe(false);

    // Con 1737 regular y 1738 regular, 1718 se habilita
    const ok: Progress = { ...p, '1737': 'regular', '1738': 'regular' };
    expect(canCursar(sub('1718'), ok)).toBe(true);
  });

  it('1709 y 1707 regulares: 1715 se puede cursar, pero rendir solo con ambas aprobadas', () => {
    const base: Progress = { '1709': 'regular', '1707': 'regular' };
    expect(canCursar(sub('1715'), base)).toBe(true);

    const rendiendo: Progress = { ...base, '1715': 'regular' };
    expect(canRendir(sub('1715'), rendiendo)).toBe(false);
    expect(canRendir(sub('1715'), { ...rendiendo, '1709': 'aprobada' })).toBe(false);
    expect(canRendir(sub('1715'), { ...rendiendo, '1707': 'aprobada' })).toBe(false);
    expect(canRendir(sub('1715'), { ...rendiendo, '1709': 'aprobada', '1707': 'aprobada' })).toBe(true);
  });
});
