import { isStatus } from '../engine';
import type { Progress, ProgressState, SlotChoices, Status } from '../engine';

/** Versión actual del formato persistido/exportado. Subirla junto con una función en `migrate`. */
export const STATE_VERSION = 1 as const;
export const EXPORT_APP_ID = 'mapa-correlativas';
const MAX_IMPORT_CHARS = 1_000_000;
const MAX_REPORTED_ERRORS = 5;

export function emptyState(): ProgressState {
  return { version: STATE_VERSION, statuses: {}, slotChoices: {} };
}

/** "pendiente" equivale a no tener entrada, así que se elimina para mantener el estado compacto. */
export function setStatus(state: ProgressState, code: string, status: Status): ProgressState {
  const statuses: Progress = { ...state.statuses };
  if (status === 'pendiente') delete statuses[code];
  else statuses[code] = status;
  return { ...state, statuses };
}

/** `optionCode = null` quita la elección. El estado de las opciones no elegidas se conserva. */
export function setSlotChoice(state: ProgressState, slotId: string, optionCode: string | null): ProgressState {
  const slotChoices: SlotChoices = { ...state.slotChoices };
  if (optionCode === null) delete slotChoices[slotId];
  else slotChoices[slotId] = optionCode;
  return { ...state, slotChoices };
}

export type ParseResult = { ok: true; state: ProgressState } | { ok: false; errors: string[] };

function fail(...errors: string[]): ParseResult {
  return { ok: false, errors };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Migra desde versiones anteriores a la actual. Hoy solo existe la v1, así que no hace nada;
 * cuando haya una v2, agregar acá `case 1: ...` que transforme el objeto.
 */
function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  return raw;
}

/**
 * Valida la FORMA del progreso: códigos como string no vacío, estados válidos, elecciones de slot como string.
 * NO valida contra la carrera actual: los códigos desconocidos (y las opciones de slots desconocidos)
 * se conservan, porque el progreso es por código y otra carrera puede usarlos.
 */
export function parseState(raw: unknown): ParseResult {
  if (!isPlainObject(raw)) return fail('El archivo no tiene el formato esperado (se esperaba un objeto JSON).');

  const version = raw.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return fail('Falta el campo "version" o no es válido.');
  }
  if (version > STATE_VERSION) {
    return fail(
      `El archivo es de una versión más nueva (${version}). Esta app entiende hasta la versión ${STATE_VERSION}.`,
    );
  }

  const data = migrate(raw);
  const rawStatuses = data.statuses;
  if (!isPlainObject(rawStatuses)) return fail('El campo "statuses" falta o no es un objeto.');
  const rawChoices = data.slotChoices === undefined ? {} : data.slotChoices;
  if (!isPlainObject(rawChoices)) return fail('El campo "slotChoices" no es un objeto.');

  const errors: string[] = [];
  const statusEntries: [string, Status][] = [];
  for (const [code, value] of Object.entries(rawStatuses)) {
    if (code.trim() === '') errors.push('Hay una materia con código vacío.');
    else if (!isStatus(value)) errors.push(`La materia ${code} tiene un estado inválido (${JSON.stringify(value)}).`);
    else if (value !== 'pendiente') statusEntries.push([code, value]);
  }

  const choiceEntries: [string, string][] = [];
  for (const [slotId, value] of Object.entries(rawChoices)) {
    if (slotId.trim() === '') errors.push('Hay un slot con id vacío.');
    else if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`La elección del slot ${slotId} no es un código válido.`);
    } else choiceEntries.push([slotId, value]);
  }

  if (errors.length > 0) {
    const shown = errors.slice(0, MAX_REPORTED_ERRORS);
    if (errors.length > shown.length) shown.push(`…y ${errors.length - shown.length} problemas más.`);
    return { ok: false, errors: shown };
  }

  return {
    ok: true,
    state: {
      version: STATE_VERSION,
      // fromEntries define propiedades propias (seguro incluso con claves como "__proto__")
      statuses: Object.fromEntries(statusEntries),
      slotChoices: Object.fromEntries(choiceEntries),
    },
  };
}

export function parseJson(text: string): ParseResult {
  if (text.length > MAX_IMPORT_CHARS) return fail('El archivo es demasiado grande para ser un progreso válido.');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail('El archivo no es un JSON válido.');
  }
  return parseState(raw);
}

/** Formato guardado en localStorage. */
export function serialize(state: ProgressState): string {
  return JSON.stringify({ version: state.version, statuses: state.statuses, slotChoices: state.slotChoices });
}

/** Formato del archivo exportado: mismo contenido que el guardado más metadatos informativos. */
export function buildExport(state: ProgressState, now: Date = new Date()): string {
  return JSON.stringify(
    {
      app: EXPORT_APP_ID,
      version: state.version,
      exportedAt: now.toISOString(),
      statuses: state.statuses,
      slotChoices: state.slotChoices,
    },
    null,
    2,
  );
}
