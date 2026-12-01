import type { Progress, Status } from './types';

export const STATUS_ORDER: readonly Status[] = ['pendiente', 'cursando', 'regular', 'aprobada'];

export function isStatus(value: unknown): value is Status {
  return typeof value === 'string' && (STATUS_ORDER as readonly string[]).includes(value);
}

export function statusRank(status: Status): number {
  return STATUS_ORDER.indexOf(status);
}

/** ¿`status` es al menos `min` en el orden de estados? */
export function atLeast(status: Status, min: Status): boolean {
  return statusRank(status) >= statusRank(min);
}

/** "aprobada" implica también regularizada. */
export function isRegularized(status: Status): boolean {
  return atLeast(status, 'regular');
}

export function isApproved(status: Status): boolean {
  return status === 'aprobada';
}

/** Estado de una materia; si no figura (o es inválido) es "pendiente". */
export function getStatus(progress: Progress, code: string): Status {
  const value = Object.prototype.hasOwnProperty.call(progress, code) ? progress[code] : undefined;
  return isStatus(value) ? value : 'pendiente';
}
