/** Estados que el usuario puede asignar, ordenados: pendiente < cursando < regular < aprobada. */
export type Status = 'pendiente' | 'cursando' | 'regular' | 'aprobada';

/** Estado derivado para mostrar en la UI. */
export type VisualState = 'bloqueada' | 'disponible' | 'cursando' | 'regular' | 'aprobada';

export interface Subject {
  code: string;
  name: string;
  cuatrimestre: number;
  credits: number;
  /**
   * Lista de OPCIONES (OR). Cada opción es una lista de códigos que se necesitan todos (AND).
   * Lista vacía = sin correlativas.
   */
  prereqs: string[][];
}

/** Materia optativa/electiva: el usuario elige una de las `options`. */
export interface Slot {
  id: string;
  name: string;
  cuatrimestre: number;
  credits: number;
  options: Subject[];
}

export interface Career {
  id: string;
  name: string;
  planName: string;
  totalCredits: number;
  subjects: Subject[];
  slots: Slot[];
}

/** Progreso por CÓDIGO de materia (no por carrera). Lo que no figura es "pendiente". */
export type Progress = Record<string, Status>;

/** slotId -> código de la opción elegida. */
export type SlotChoices = Record<string, string>;

/** Estado persistible completo (lo usa el store en la Fase 2). */
export interface ProgressState {
  version: 1;
  statuses: Progress;
  slotChoices: SlotChoices;
}

/** Una materia que depende de otra; `slotId` != null si es opción de un slot. */
export interface Dependent {
  subject: Subject;
  slotId: string | null;
}
