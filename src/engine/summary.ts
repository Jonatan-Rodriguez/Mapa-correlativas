import { getVisualState } from './rules';
import { getStatus, isApproved } from './status';
import type { Career, Progress, SlotChoices, VisualState } from './types';

/**
 * Cuenta materias por estado visual. Un slot cuenta como UNA materia:
 * con opción elegida toma el estado de esa opción; sin elegir es "disponible" si alguna opción lo está.
 */
export function countByState(career: Career, progress: Progress, choices: SlotChoices): Record<VisualState, number> {
  const counts: Record<VisualState, number> = { bloqueada: 0, disponible: 0, cursando: 0, regular: 0, aprobada: 0 };
  for (const subject of career.subjects) counts[getVisualState(subject, progress)] += 1;
  for (const slot of career.slots) {
    const chosen = slot.options.find((o) => o.code === choices[slot.id]);
    if (chosen) {
      counts[getVisualState(chosen, progress)] += 1;
    } else {
      const anyAvailable = slot.options.some((o) => getVisualState(o, progress) === 'disponible');
      counts[anyAvailable ? 'disponible' : 'bloqueada'] += 1;
    }
  }
  return counts;
}

export interface SubjectsSummary {
  approved: number;
  total: number;
}

/**
 * Materias aprobadas y totales desde los datos (subjects.length + slots.length).
 * Cada slot cuenta como 1 materia y se considera aprobada cuando su opción elegida está aprobada.
 * Admite un filtro opcional por cuatrimestre (p. ej. para contar por año).
 */
export function countApprovedSubjects(
  career: Career,
  progress: Progress,
  choices: SlotChoices,
  filter: (cuatrimestre: number) => boolean = () => true,
): SubjectsSummary {
  let approved = 0;
  let total = 0;
  for (const subject of career.subjects) {
    if (!filter(subject.cuatrimestre)) continue;
    total += 1;
    if (isApproved(getStatus(progress, subject.code))) approved += 1;
  }
  for (const slot of career.slots) {
    if (!filter(slot.cuatrimestre)) continue;
    total += 1;
    const chosen = slot.options.find((o) => o.code === choices[slot.id]);
    if (chosen && isApproved(getStatus(progress, chosen.code))) approved += 1;
  }
  return { approved, total };
}
