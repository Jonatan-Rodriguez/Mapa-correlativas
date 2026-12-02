import { describe, expect, it } from 'vitest';
import { countApprovedSubjects } from './summary';
import tuds from '../data/careers/tuds.json';
import type { Career, Progress } from './types';

const career = tuds as Career;
const year = (n: number) => (c: number) => Math.ceil(c / 2) === n;

describe('countApprovedSubjects', () => {
  it('calcula el total como subjects.length + slots.length (23 en la TUDS) y 0 aprobadas sin progreso', () => {
    expect(countApprovedSubjects(career, {}, {})).toEqual({ approved: 0, total: 23 });
  });

  it('con 1700 y 1701 aprobadas da 2 de 23', () => {
    const p: Progress = { '1700': 'aprobada', '1701': 'aprobada' };
    expect(countApprovedSubjects(career, p, {})).toEqual({ approved: 2, total: 23 });
  });

  it('sumar la opción elegida de la optativa aprobada da 3 de 23', () => {
    const p: Progress = { '1700': 'aprobada', '1701': 'aprobada', '1850': 'aprobada' };
    expect(countApprovedSubjects(career, p, { '1740': '1850' })).toEqual({ approved: 3, total: 23 });
  });

  it('no cuenta opciones aprobadas si el slot no tiene esa opción elegida', () => {
    const p: Progress = { '1700': 'aprobada', '1850': 'aprobada' };
    expect(countApprovedSubjects(career, p, {})).toEqual({ approved: 1, total: 23 });
    expect(countApprovedSubjects(career, p, { '1740': '1999' })).toEqual({ approved: 1, total: 23 });
  });

  it('estados "regular" y "cursando" no suman como aprobadas', () => {
    const p: Progress = {
      '1700': 'aprobada',
      '1701': 'regular',
      '1702': 'cursando',
      '1850': 'regular',
    };
    expect(countApprovedSubjects(career, p, { '1740': '1850' })).toEqual({ approved: 1, total: 23 });
  });

  it('admite filtrar por año (10 en Año 1, 11 en Año 2 con optativa, 2 en Año 3)', () => {
    const p: Progress = { '1700': 'aprobada', '1701': 'aprobada', '1850': 'aprobada' };
    const choices = { '1740': '1850' };
    expect(countApprovedSubjects(career, p, choices, year(1))).toEqual({ approved: 2, total: 10 });
    expect(countApprovedSubjects(career, p, choices, year(2))).toEqual({ approved: 1, total: 11 });
    expect(countApprovedSubjects(career, p, choices, year(3))).toEqual({ approved: 0, total: 2 });
  });
});
