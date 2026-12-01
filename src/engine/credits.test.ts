import { describe, expect, it } from 'vitest';
import { approvedCredits, creditsPercent, totalCredits } from './credits';
import { fixture } from './fixture';
import { validateCareer } from './validate';
import { careers } from '../data/catalog';
import tuds from '../data/careers/tuds.json';
import type { Career, Progress } from './types';

const career = tuds as Career;

describe('datos de la TUDS', () => {
  it('tiene 22 materias obligatorias que suman 98 créditos', () => {
    expect(career.subjects).toHaveLength(22);
    expect(career.subjects.reduce((s, x) => s + x.credits, 0)).toBe(98);
  });

  it('con el slot optativo (4) suma 102 y coincide con totalCredits', () => {
    expect(career.slots).toHaveLength(1);
    expect(career.slots[0].credits).toBe(4);
    expect(career.slots[0].options).toHaveLength(6);
    expect(totalCredits(career)).toBe(102);
    expect(career.totalCredits).toBe(102);
  });

  it('es una carrera válida (sin códigos duplicados, prereqs inexistentes ni ciclos)', () => {
    expect(validateCareer(career)).toEqual([]);
  });

  it('el catálogo la expone', () => {
    expect(careers.map((c) => c.id)).toContain('tuds');
  });
});

describe('validateCareer', () => {
  it('detecta prereq inexistente, duplicados, ciclos y total incorrecto', () => {
    const bad: Career = {
      ...fixture,
      totalCredits: 1,
      subjects: [
        { code: 'A', name: 'A', cuatrimestre: 1, credits: 4, prereqs: [['B']] },
        { code: 'B', name: 'B', cuatrimestre: 1, credits: 4, prereqs: [['A']] },
        { code: 'B', name: 'B2', cuatrimestre: 1, credits: 4, prereqs: [] },
        { code: 'C', name: 'C', cuatrimestre: 1, credits: 4, prereqs: [['NOPE']] },
      ],
      slots: [],
    };
    const errors = validateCareer(bad).join('\n');
    expect(errors).toContain('duplicado: B');
    expect(errors).toContain('NOPE');
    expect(errors).toContain('totalCredits');
  });

  it('detecta ciclos de correlativas', () => {
    const cyclic: Career = {
      ...fixture,
      totalCredits: 8,
      subjects: [
        { code: 'A', name: 'A', cuatrimestre: 1, credits: 4, prereqs: [['B']] },
        { code: 'B', name: 'B', cuatrimestre: 1, credits: 4, prereqs: [['A']] },
      ],
      slots: [],
    };
    expect(validateCareer(cyclic).join('\n')).toContain('Ciclo');
  });
});

describe('créditos', () => {
  it('sin progreso son 0', () => {
    expect(approvedCredits(career, {}, {})).toBe(0);
    expect(creditsPercent(career, {}, {})).toBe(0);
  });

  it('suma solo materias aprobadas', () => {
    const p: Progress = { '1701': 'aprobada', '1700': 'aprobada', '1702': 'regular', '592': 'cursando' };
    expect(approvedCredits(career, p, {})).toBe(12);
  });

  it('suma la opción elegida del slot solo si está aprobada', () => {
    const choices = { '1740': '1850' };
    expect(approvedCredits(career, { '1850': 'regular' }, choices)).toBe(0);
    expect(approvedCredits(career, { '1850': 'aprobada' }, choices)).toBe(4);
  });

  it('ignora opciones aprobadas que no son la elegida o sin elección', () => {
    expect(approvedCredits(career, { '1850': 'aprobada', '1999': 'aprobada' }, { '1740': '1999' })).toBe(4);
    expect(approvedCredits(career, { '1850': 'aprobada' }, {})).toBe(0);
  });

  it('todo aprobado con optativa elegida da 102 y 100%', () => {
    const p: Progress = Object.fromEntries(career.subjects.map((s) => [s.code, 'aprobada']));
    p['1999'] = 'aprobada';
    const choices = { '1740': '1999' };
    expect(approvedCredits(career, p, choices)).toBe(102);
    expect(creditsPercent(career, p, choices)).toBe(100);
  });

  it('redondea el porcentaje a un decimal', () => {
    // 4 / 102 = 3.92...
    expect(creditsPercent(career, { '1700': 'aprobada' }, {})).toBe(3.9);
  });
});
