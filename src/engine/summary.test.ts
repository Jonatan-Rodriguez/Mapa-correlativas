import { describe, expect, it } from 'vitest';
import { approvedCredits, creditsSummary } from './credits';
import { countByState } from './summary';
import tuds from '../data/careers/tuds.json';
import type { Career, Progress } from './types';

const career = tuds as Career;
const year = (n: number) => (c: number) => Math.ceil(c / 2) === n;
const sample: Progress = { '1700': 'aprobada', '1701': 'aprobada', '1702': 'aprobada', '1703': 'aprobada', '1704': 'regular' };

describe('creditsSummary', () => {
  it('totales por cuatrimestre y por año de la TUDS', () => {
    expect(creditsSummary(career, {}, {}, (c) => c === 1).total).toBe(24);
    expect(creditsSummary(career, {}, {}, (c) => c === 4).total).toBe(24); // 20 + 4 de la optativa
    expect(creditsSummary(career, {}, {}, year(1)).total).toBe(48);
    expect(creditsSummary(career, {}, {}, year(2)).total).toBe(46);
    expect(creditsSummary(career, {}, {}, year(3)).total).toBe(8);
  });

  it('los años suman el total del plan (102)', () => {
    const total = [1, 2, 3].reduce((s, n) => s + creditsSummary(career, {}, {}, year(n)).total, 0);
    expect(total).toBe(102);
  });

  it('aprobados por año con el progreso de ejemplo (regular no cuenta)', () => {
    expect(creditsSummary(career, sample, {}, year(1)).approved).toBe(20);
    expect(creditsSummary(career, sample, {}, year(2)).approved).toBe(0);
  });

  it('sin filtro coincide con approvedCredits, incluida la optativa elegida', () => {
    const p: Progress = { ...sample, '1850': 'aprobada' };
    const choices = { '1740': '1850' };
    expect(creditsSummary(career, p, choices).approved).toBe(approvedCredits(career, p, choices));
    expect(creditsSummary(career, p, choices, (c) => c === 4).approved).toBe(4);
  });
});

describe('countByState', () => {
  it('estado vacío: 11 disponibles (10 obligatorias + optativa sin elegir) y 12 bloqueadas', () => {
    const c = countByState(career, {}, {});
    expect(c).toEqual({ bloqueada: 12, disponible: 11, cursando: 0, regular: 0, aprobada: 0 });
  });

  it('con el progreso de ejemplo', () => {
    const c = countByState(career, sample, {});
    expect(c.aprobada).toBe(4);
    expect(c.regular).toBe(1);
    expect(c.cursando).toBe(0);
    expect(c.bloqueada + c.disponible + c.cursando + c.regular + c.aprobada).toBe(23); // 22 + 1 slot
    expect(c.disponible).toBeGreaterThan(0);
  });

  it('un slot elegido cuenta con el estado de su opción', () => {
    const c = countByState(career, { '1850': 'cursando' }, { '1740': '1850' });
    expect(c.cursando).toBe(1);
  });
});
