import { describe, expect, it } from 'vitest';
import { readyToRendir, suggestions } from './suggestions';
import { fixture } from './fixture';
import tuds from '../data/careers/tuds.json';
import type { Career, Progress } from './types';

const career = tuds as Career;
const codes = (list: { subject: { code: string } }[]) => list.map((s) => s.subject.code);

describe('suggestions', () => {
  it('sin progreso: solo materias sin correlativas, la que más desbloquea primero', () => {
    const list = suggestions(career, {}, {});
    expect(codes(list)).toContain('1701');
    expect(codes(list)).not.toContain('1704');
    expect(codes(list)[0]).toBe('1701');
    // incluye opciones de slot sin correlativas mientras no haya elección
    expect(codes(list)).toEqual(expect.arrayContaining(['1850', '1935', '1999']));
    expect(codes(list)).not.toContain('1739');
  });

  it('está ordenada por cantidad de materias que desbloquea (descendente)', () => {
    const counts = suggestions(career, {}, {}).map((s) => s.unlocksCount);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it('no sugiere materias ya cursando/regular/aprobada', () => {
    const p: Progress = { '1701': 'cursando', '1700': 'regular', '1702': 'aprobada' };
    const list = codes(suggestions(career, p, {}));
    expect(list).not.toContain('1701');
    expect(list).not.toContain('1700');
    expect(list).not.toContain('1702');
    expect(list).toContain('1705'); // Álgebra II se habilita con Álgebra I aprobada
  });

  it('habilita materias al regularizar la correlativa', () => {
    const list = codes(suggestions(career, { '1701': 'regular' }, {}));
    expect(list).toContain('1704');
    expect(list).not.toContain('1739'); // Diseño de Páginas Web necesita 1704, no 1701
    const next = codes(suggestions(career, { '1701': 'regular', '1704': 'regular' }, {}));
    expect(next).toContain('1739');
    expect(next).toContain('1709');
  });

  it('con slot elegido, solo esa opción es candidata', () => {
    const list = codes(suggestions(career, {}, { '1740': '1850' }));
    expect(list).toContain('1850');
    expect(list).not.toContain('1935');
    expect(list).not.toContain('1999');
  });

  it('opciones OR (fixture)', () => {
    expect(codes(suggestions(fixture, {}, {}))).not.toContain('X');
    expect(codes(suggestions(fixture, { B: 'regular', C: 'regular' }, {}))).toContain('X');
  });

  it('desempata por cadena transitiva', () => {
    const list = suggestions(career, {}, {});
    // 1700 y 1703 desbloquean 2 directas; la cadena de 1700 (5) es más larga que la de 1703 (4)
    const a = list.find((s) => s.subject.code === '1700');
    const b = list.find((s) => s.subject.code === '1703');
    expect(a?.unlocksCount).toBe(b?.unlocksCount);
    expect(a?.chainCount).toBe(5);
    expect(b?.chainCount).toBe(4);
    expect(codes(list).indexOf('1700')).toBeLessThan(codes(list).indexOf('1703'));
  });
});

describe('readyToRendir', () => {
  it('lista regulares con correlativas aprobadas', () => {
    const p: Progress = { '1701': 'aprobada', '1704': 'regular', '1700': 'regular', '1702': 'regular' };
    const list = codes(readyToRendir(career, p, {}));
    expect(list).toContain('1704'); // correlativa aprobada
    expect(list).toContain('1700'); // sin correlativas
    expect(readyToRendir(career, { '1701': 'regular', '1704': 'regular' }, {})).not.toContainEqual(
      expect.objectContaining({ subject: expect.objectContaining({ code: '1704' }) }),
    );
  });

  it('no incluye aprobadas ni cursando', () => {
    const list = codes(readyToRendir(career, { '1700': 'aprobada', '1701': 'cursando' }, {}));
    expect(list).toEqual([]);
  });
});
