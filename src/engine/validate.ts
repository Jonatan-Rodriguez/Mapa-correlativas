import { allSubjects } from './graph';
import { totalCredits } from './credits';
import type { Career } from './types';

/** Valida la consistencia interna de una carrera. Devuelve la lista de errores (vacía = válida). */
export function validateCareer(career: Career): string[] {
  const errors: string[] = [];
  const subjects = allSubjects(career);

  // Códigos duplicados
  const seen = new Set<string>();
  for (const s of subjects) {
    if (seen.has(s.code)) errors.push(`Código de materia duplicado: ${s.code}`);
    seen.add(s.code);
  }

  const slotIds = new Set<string>();
  for (const slot of career.slots) {
    if (slotIds.has(slot.id)) errors.push(`Id de slot duplicado: ${slot.id}`);
    slotIds.add(slot.id);
    if (slot.options.length === 0) errors.push(`El slot ${slot.id} no tiene opciones`);
    for (const o of slot.options) {
      if (o.credits !== slot.credits) {
        errors.push(`La opción ${o.code} tiene ${o.credits} créditos pero el slot ${slot.id} tiene ${slot.credits}`);
      }
    }
  }

  for (const s of subjects) {
    if (!(s.credits > 0)) errors.push(`La materia ${s.code} tiene créditos inválidos`);
    if (!Number.isInteger(s.cuatrimestre) || s.cuatrimestre < 1) {
      errors.push(`La materia ${s.code} tiene cuatrimestre inválido`);
    }
    for (const option of s.prereqs) {
      for (const pre of option) {
        if (pre === s.code) errors.push(`La materia ${s.code} es correlativa de sí misma`);
        else if (!seen.has(pre)) errors.push(`La materia ${s.code} requiere ${pre}, que no existe`);
      }
    }
  }

  // Ciclos (DFS con colores)
  const byCode = new Map(subjects.map((s) => [s.code, s]));
  const color = new Map<string, 1 | 2>(); // 1 = en curso, 2 = terminado
  const reported = new Set<string>();
  const visit = (code: string): void => {
    const state = color.get(code);
    if (state === 2) return;
    if (state === 1) {
      if (!reported.has(code)) {
        reported.add(code);
        errors.push(`Ciclo de correlativas que involucra a ${code}`);
      }
      return;
    }
    color.set(code, 1);
    const subject = byCode.get(code);
    if (subject) {
      for (const pre of subject.prereqs.flat()) if (pre !== code && byCode.has(pre)) visit(pre);
    }
    color.set(code, 2);
  };
  for (const s of subjects) visit(s.code);

  const computed = totalCredits(career);
  if (career.totalCredits !== computed) {
    errors.push(`totalCredits declara ${career.totalCredits} pero la suma de materias es ${computed}`);
  }

  return errors;
}
