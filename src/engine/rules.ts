import { atLeast, getStatus } from './status';
import type { Progress, Status, Subject, VisualState } from './types';

function optionMet(option: string[], progress: Progress, min: Status): boolean {
  return option.every((code) => atLeast(getStatus(progress, code), min));
}

function prereqsMet(subject: Subject, progress: Progress, min: Status): boolean {
  if (subject.prereqs.length === 0) return true;
  return subject.prereqs.some((option) => optionMet(option, progress, min));
}

/** Se puede cursar si alguna opción tiene TODAS sus materias regulares o aprobadas. */
export function canCursar(subject: Subject, progress: Progress): boolean {
  return prereqsMet(subject, progress, 'regular');
}

/** Se puede rendir si la materia está regular/aprobada Y alguna opción tiene TODAS aprobadas. */
export function canRendir(subject: Subject, progress: Progress): boolean {
  if (!atLeast(getStatus(progress, subject.code), 'regular')) return false;
  return prereqsMet(subject, progress, 'aprobada');
}

/**
 * Un estado es inconsistente con las correlativas si:
 * - cursando/regular/aprobada sin poder cursar (correlativas no regularizadas), o
 * - aprobada sin correlativas aprobadas.
 * Nunca se bloquea: solo se advierte.
 */
export function isInconsistent(subject: Subject, progress: Progress): boolean {
  const status = getStatus(progress, subject.code);
  if (status === 'pendiente') return false;
  if (!canCursar(subject, progress)) return true;
  if (status === 'aprobada' && !prereqsMet(subject, progress, 'aprobada')) return true;
  return false;
}

export function getVisualState(subject: Subject, progress: Progress): VisualState {
  const status = getStatus(progress, subject.code);
  if (status === 'pendiente') return canCursar(subject, progress) ? 'disponible' : 'bloqueada';
  return status;
}

export interface SubjectView {
  state: VisualState;
  /** Solo relevante para "regular": ya cumple para rendir. */
  canRendir: boolean;
  inconsistent: boolean;
}

export function getSubjectView(subject: Subject, progress: Progress): SubjectView {
  return {
    state: getVisualState(subject, progress),
    canRendir: canRendir(subject, progress),
    inconsistent: isInconsistent(subject, progress),
  };
}

export interface PrereqItem {
  code: string;
  status: Status;
  /** Cumple el requisito para cursar (regular o aprobada). */
  okToCursar: boolean;
  /** Cumple el requisito para rendir (aprobada). */
  okToRendir: boolean;
}

export interface PrereqOptionView {
  items: PrereqItem[];
  cursarMet: boolean;
  rendirMet: boolean;
}

/** Detalle de cada opción de correlativas con el estado actual de cada materia (para el panel). */
export function describePrereqs(subject: Subject, progress: Progress): PrereqOptionView[] {
  return subject.prereqs.map((option) => ({
    items: option.map((code) => {
      const status = getStatus(progress, code);
      return { code, status, okToCursar: atLeast(status, 'regular'), okToRendir: status === 'aprobada' };
    }),
    cursarMet: optionMet(option, progress, 'regular'),
    rendirMet: optionMet(option, progress, 'aprobada'),
  }));
}
