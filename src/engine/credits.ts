import { getStatus, isApproved } from './status';
import type { Career, Progress, SlotChoices } from './types';

/** Créditos totales del plan: obligatorias + un valor por cada slot. */
export function totalCredits(career: Career): number {
  const mandatory = career.subjects.reduce((sum, s) => sum + s.credits, 0);
  const slots = career.slots.reduce((sum, s) => sum + s.credits, 0);
  return mandatory + slots;
}

/** Suma de créditos de materias aprobadas + la opción elegida de cada slot si está aprobada. */
export function approvedCredits(career: Career, progress: Progress, choices: SlotChoices): number {
  let total = 0;
  for (const subject of career.subjects) {
    if (isApproved(getStatus(progress, subject.code))) total += subject.credits;
  }
  for (const slot of career.slots) {
    const chosen = slot.options.find((o) => o.code === choices[slot.id]);
    if (chosen && isApproved(getStatus(progress, chosen.code))) total += chosen.credits;
  }
  return total;
}

/** Porcentaje 0-100 redondeado a un decimal. */
export function creditsPercent(career: Career, progress: Progress, choices: SlotChoices): number {
  const total = totalCredits(career);
  if (total === 0) return 0;
  const pct = (approvedCredits(career, progress, choices) / total) * 100;
  return Math.round(pct * 10) / 10;
}

export interface CreditsSummary {
  approved: number;
  total: number;
}

/**
 * Créditos aprobados y totales de las materias (y slots) cuyo cuatrimestre cumple `filter`.
 * Sirve para el resumen por año ("X / Y créditos") y por cuatrimestre.
 */
export function creditsSummary(
  career: Career,
  progress: Progress,
  choices: SlotChoices,
  filter: (cuatrimestre: number) => boolean = () => true,
): CreditsSummary {
  let approved = 0;
  let total = 0;
  for (const subject of career.subjects) {
    if (!filter(subject.cuatrimestre)) continue;
    total += subject.credits;
    if (isApproved(getStatus(progress, subject.code))) approved += subject.credits;
  }
  for (const slot of career.slots) {
    if (!filter(slot.cuatrimestre)) continue;
    total += slot.credits;
    const chosen = slot.options.find((o) => o.code === choices[slot.id]);
    if (chosen && isApproved(getStatus(progress, chosen.code))) approved += chosen.credits;
  }
  return { approved, total };
}
