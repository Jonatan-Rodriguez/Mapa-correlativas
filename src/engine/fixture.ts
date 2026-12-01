import type { Career, Subject } from './types';

export function mk(code: string, prereqs: string[][] = [], credits = 4, cuatrimestre = 1): Subject {
  return { code, name: `Materia ${code}`, cuatrimestre, credits, prereqs };
}

/**
 * Carrera sintética para casos de opciones OR:
 *  A, B, C sin correlativas
 *  X  requiere (A) OR (B AND C)
 *  Y  requiere (X)
 *  Slot S con opciones O1 (requiere A) y O2 (sin correlativas); Z requiere O1
 */
export const fixture: Career = {
  id: 'fx',
  name: 'Fixture',
  planName: 'Test',
  totalCredits: 28,
  subjects: [
    mk('A'),
    mk('B'),
    mk('C'),
    mk('X', [['A'], ['B', 'C']], 4, 2),
    mk('Y', [['X']], 4, 3),
    mk('Z', [['O1']], 4, 3),
  ],
  slots: [
    {
      id: 'S',
      name: 'Optativa',
      cuatrimestre: 2,
      credits: 4,
      options: [mk('O1', [['A']], 4, 2), mk('O2', [], 4, 2)],
    },
  ],
};
