import type { Career, Status, VisualState } from '../engine';

export const STATUS_LABEL: Record<Status, string> = {
  pendiente: 'Pendiente',
  cursando: 'Cursando',
  regular: 'Regular',
  aprobada: 'Aprobada',
};

export const STATUS_OPTIONS: readonly Status[] = ['pendiente', 'cursando', 'regular', 'aprobada'];

export const STATE_ORDER: readonly VisualState[] = ['bloqueada', 'disponible', 'cursando', 'regular', 'aprobada'];

export const STATE_LABEL: Record<VisualState, string> = {
  bloqueada: 'Bloqueada',
  disponible: 'Disponible',
  cursando: 'Cursando',
  regular: 'Regular',
  aprobada: 'Aprobada',
};

export const STATE_HINT: Record<VisualState, string> = {
  bloqueada: 'Faltan correlativas para cursarla',
  disponible: 'Ya podés cursarla',
  cursando: 'La estás cursando',
  regular: 'Cursada aprobada, falta el final',
  aprobada: 'Materia aprobada',
};

// Clases completas (Tailwind no detecta nombres dinámicos). 100 % opacas para que ninguna línea SVG se trasluzca.
export const STATE_CLASS: Record<VisualState, string> = {
  bloqueada: 'border-st-bloqueada-border bg-st-bloqueada-bg text-st-bloqueada-fg shadow-none',
  disponible: 'border-st-disponible-border bg-st-disponible-bg text-st-disponible-fg shadow-card hover:border-accent/60',
  cursando: 'border-st-cursando-border bg-st-cursando-bg text-st-cursando-fg shadow-card',
  regular: 'border-st-regular-border bg-st-regular-bg text-st-regular-fg shadow-card',
  aprobada: 'border-st-aprobada-border bg-st-aprobada-bg text-st-aprobada-fg shadow-card',
};

export const STATE_MUTED_CLASS: Record<VisualState, string> = {
  bloqueada: 'text-st-bloqueada-muted',
  disponible: 'text-st-disponible-muted',
  cursando: 'text-st-cursando-muted',
  regular: 'text-st-regular-muted',
  aprobada: 'text-st-aprobada-muted',
};

/** Estilo atenuado 100 % opaco (nunca usa opacity en la tarjeta). */
export const DIMMED_CARD_CLASS = 'border-dim-border bg-dim-bg text-dim-fg shadow-none';

/** Selección en el mapa: una materia obligatoria o una materia optativa (slot). */
export type Selection = { kind: 'subject'; code: string } | { kind: 'slot'; id: string };

export function selectionKey(sel: Selection): string {
  return sel.kind === 'subject' ? `s:${sel.code}` : `o:${sel.id}`;
}

/** Si el código es opción de un slot, se selecciona el slot; si no, la materia. */
export function selectionForCode(career: Career, code: string): Selection {
  const slot = career.slots.find((s) => s.options.some((o) => o.code === code));
  return slot ? { kind: 'slot', id: slot.id } : { kind: 'subject', code };
}

export function yearOf(cuatrimestre: number): number {
  return Math.ceil(cuatrimestre / 2);
}
