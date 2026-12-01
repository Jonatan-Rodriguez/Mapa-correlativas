import { describe, expect, it } from 'vitest';
import { canCursar, canRendir, describePrereqs, getSubjectView, getVisualState, isInconsistent } from './rules';
import { fixture } from './fixture';
import { findSubject } from './graph';
import type { Progress, Subject } from './types';
import tuds from '../data/careers/tuds.json';
import type { Career } from './types';

const career = tuds as Career;
const sub = (code: string): Subject => {
  const s = findSubject(career, code);
  if (!s) throw new Error(`No existe ${code}`);
  return s;
};
const fx = (code: string): Subject => findSubject(fixture, code) as Subject;

describe('canCursar', () => {
  it('materia sin correlativas siempre se puede cursar', () => {
    expect(canCursar(sub('1701'), {})).toBe(true);
  });

  it('requiere correlativas regulares o aprobadas, no alcanza con cursando', () => {
    const s = sub('1704');
    expect(canCursar(s, {})).toBe(false);
    expect(canCursar(s, { '1701': 'cursando' })).toBe(false);
    expect(canCursar(s, { '1701': 'regular' })).toBe(true);
    expect(canCursar(s, { '1701': 'aprobada' })).toBe(true);
  });

  it('con correlativas AND necesita todas (Diseño Lógico)', () => {
    const s = sub('1706');
    expect(canCursar(s, { '1701': 'regular', '1700': 'regular' })).toBe(false);
    expect(canCursar(s, { '1701': 'regular', '1700': 'aprobada', '1703': 'regular' })).toBe(true);
  });

  it('opciones OR: alcanza con que una opción se cumpla', () => {
    const x = fx('X');
    expect(canCursar(x, {})).toBe(false);
    expect(canCursar(x, { A: 'regular' })).toBe(true);
    expect(canCursar(x, { B: 'regular' })).toBe(false);
    expect(canCursar(x, { B: 'regular', C: 'aprobada' })).toBe(true);
  });
});

describe('canRendir', () => {
  it('no se puede rendir si la materia no está regular ni aprobada', () => {
    expect(canRendir(sub('1701'), {})).toBe(false);
    expect(canRendir(sub('1701'), { '1701': 'cursando' })).toBe(false);
    expect(canRendir(sub('1701'), { '1701': 'regular' })).toBe(true);
  });

  it('requiere correlativas aprobadas, no solo regulares', () => {
    const s = sub('1704');
    expect(canRendir(s, { '1704': 'regular', '1701': 'regular' })).toBe(false);
    expect(canRendir(s, { '1704': 'regular', '1701': 'aprobada' })).toBe(true);
    expect(canRendir(s, { '1704': 'aprobada', '1701': 'aprobada' })).toBe(true);
  });

  it('opciones OR: una opción totalmente aprobada alcanza', () => {
    const x = fx('X');
    expect(canRendir(x, { X: 'regular', A: 'regular' })).toBe(false);
    expect(canRendir(x, { X: 'regular', A: 'aprobada' })).toBe(true);
    expect(canRendir(x, { X: 'regular', B: 'aprobada', C: 'regular' })).toBe(false);
    expect(canRendir(x, { X: 'regular', B: 'aprobada', C: 'aprobada' })).toBe(true);
  });
});

describe('estado visual', () => {
  it('bloqueada / disponible', () => {
    expect(getVisualState(sub('1704'), {})).toBe('bloqueada');
    expect(getVisualState(sub('1704'), { '1701': 'regular' })).toBe('disponible');
    expect(getVisualState(sub('1701'), {})).toBe('disponible');
  });

  it('cursando, regular y aprobada reflejan el estado guardado', () => {
    const p: Progress = { '1701': 'cursando', '1700': 'regular', '1702': 'aprobada' };
    expect(getVisualState(sub('1701'), p)).toBe('cursando');
    expect(getVisualState(sub('1700'), p)).toBe('regular');
    expect(getVisualState(sub('1702'), p)).toBe('aprobada');
  });

  it('regular indica si ya puede rendir', () => {
    expect(getSubjectView(sub('1704'), { '1704': 'regular', '1701': 'regular' }).canRendir).toBe(false);
    expect(getSubjectView(sub('1704'), { '1704': 'regular', '1701': 'aprobada' }).canRendir).toBe(true);
  });

  it('ignora valores inválidos en el progreso (tratados como pendiente)', () => {
    const p = { '1701': 'cualquier-cosa' } as unknown as Progress;
    expect(getVisualState(sub('1701'), p)).toBe('disponible');
  });
});

describe('inconsistencias', () => {
  it('pendiente nunca es inconsistente', () => {
    expect(isInconsistent(sub('1704'), {})).toBe(false);
  });

  it('aprobada sin correlativas es inconsistente pero se permite', () => {
    const p: Progress = { '1704': 'aprobada' };
    expect(isInconsistent(sub('1704'), p)).toBe(true);
    expect(getSubjectView(sub('1704'), p).state).toBe('aprobada');
  });

  it('aprobada con correlativas solo regulares es inconsistente', () => {
    expect(isInconsistent(sub('1704'), { '1704': 'aprobada', '1701': 'regular' })).toBe(true);
    expect(isInconsistent(sub('1704'), { '1704': 'aprobada', '1701': 'aprobada' })).toBe(false);
  });

  it('regular o cursando sin poder cursar es inconsistente', () => {
    expect(isInconsistent(sub('1704'), { '1704': 'cursando' })).toBe(true);
    expect(isInconsistent(sub('1704'), { '1704': 'regular', '1701': 'cursando' })).toBe(true);
    expect(isInconsistent(sub('1704'), { '1704': 'regular', '1701': 'regular' })).toBe(false);
  });
});

describe('describePrereqs', () => {
  it('detalla cada opción con el estado de cada correlativa', () => {
    const [opt] = describePrereqs(sub('1706'), { '1701': 'aprobada', '1700': 'regular' });
    expect(opt.items.map((i) => [i.code, i.status])).toEqual([
      ['1701', 'aprobada'],
      ['1700', 'regular'],
      ['1703', 'pendiente'],
    ]);
    expect(opt.cursarMet).toBe(false);
    expect(opt.rendirMet).toBe(false);
  });

  it('maneja múltiples opciones', () => {
    const opts = describePrereqs(fx('X'), { B: 'aprobada', C: 'aprobada' });
    expect(opts).toHaveLength(2);
    expect(opts[0].cursarMet).toBe(false);
    expect(opts[1].cursarMet).toBe(true);
    expect(opts[1].rendirMet).toBe(true);
  });

  it('sin correlativas devuelve lista vacía', () => {
    expect(describePrereqs(sub('1701'), {})).toEqual([]);
  });
});
