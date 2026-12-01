import { allDependents, directUnlocks, transitiveUnlocks } from './graph';
import { canCursar, canRendir } from './rules';
import { getStatus } from './status';
import type { Career, Progress, SlotChoices, Subject } from './types';

export interface Suggestion {
  subject: Subject;
  slotId: string | null;
  /** Materias que desbloquea directamente. */
  unlocksCount: number;
  /** Materias en la cadena completa de dependencias. */
  chainCount: number;
}

/**
 * Materias candidatas: obligatorias + opciones de slots.
 * Si el usuario ya eligió una opción de un slot, solo esa opción es candidata.
 */
function candidates(career: Career, choices: SlotChoices) {
  return allDependents(career).filter(
    (d) => d.slotId === null || choices[d.slotId] === undefined || choices[d.slotId] === d.subject.code,
  );
}

function toSuggestion(career: Career, subject: Subject, slotId: string | null): Suggestion {
  return {
    subject,
    slotId,
    unlocksCount: directUnlocks(career, subject.code).length,
    chainCount: transitiveUnlocks(career, subject.code).length,
  };
}

function compare(a: Suggestion, b: Suggestion): number {
  return (
    b.unlocksCount - a.unlocksCount ||
    b.chainCount - a.chainCount ||
    a.subject.cuatrimestre - b.subject.cuatrimestre ||
    a.subject.code.localeCompare(b.subject.code, 'es', { numeric: true })
  );
}

/** Materias pendientes que ya se pueden cursar, ordenadas por cantidad de materias que desbloquean (desc). */
export function suggestions(career: Career, progress: Progress, choices: SlotChoices): Suggestion[] {
  return candidates(career, choices)
    .filter(({ subject }) => getStatus(progress, subject.code) === 'pendiente' && canCursar(subject, progress))
    .map(({ subject, slotId }) => toSuggestion(career, subject, slotId))
    .sort(compare);
}

/** Materias regulares que ya cumplen las correlativas para rendir (mismo orden que las sugerencias). */
export function readyToRendir(career: Career, progress: Progress, choices: SlotChoices): Suggestion[] {
  return candidates(career, choices)
    .filter(({ subject }) => getStatus(progress, subject.code) === 'regular' && canRendir(subject, progress))
    .map(({ subject, slotId }) => toSuggestion(career, subject, slotId))
    .sort(compare);
}
