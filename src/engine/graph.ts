import type { Career, Dependent, Subject } from './types';

/** Todas las materias de la carrera: obligatorias + opciones de slots. */
export function allSubjects(career: Career): Subject[] {
  return [...career.subjects, ...career.slots.flatMap((s) => s.options)];
}

/** Todas las materias con su slot (null si es obligatoria). */
export function allDependents(career: Career): Dependent[] {
  return [
    ...career.subjects.map((subject) => ({ subject, slotId: null })),
    ...career.slots.flatMap((slot) => slot.options.map((subject) => ({ subject, slotId: slot.id }))),
  ];
}

export function findSubject(career: Career, code: string): Subject | undefined {
  return allSubjects(career).find((s) => s.code === code);
}

/** Códigos que aparecen en cualquier opción de correlativas, sin repetir. */
export function directPrereqCodes(subject: Subject): string[] {
  return [...new Set(subject.prereqs.flat())];
}

/** Materias (y opciones de slots) que dependen DIRECTAMENTE de `code`. */
export function directUnlocks(career: Career, code: string): Dependent[] {
  return allDependents(career).filter((d) => d.subject.prereqs.some((option) => option.includes(code)));
}

/** Cadena completa de dependientes (transitivos), en orden de descubrimiento. Sin repetidos. */
export function transitiveUnlocks(career: Career, code: string): Dependent[] {
  const visited = new Set<string>([code]);
  const result: Dependent[] = [];
  const queue: string[] = [code];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const dep of directUnlocks(career, current)) {
      if (visited.has(dep.subject.code)) continue;
      visited.add(dep.subject.code);
      result.push(dep);
      queue.push(dep.subject.code);
    }
  }
  return result;
}

/** Todas las materias de las que `code` depende, directa o indirectamente (en cualquier opción). */
export function transitivePrereqCodes(career: Career, code: string): string[] {
  const visited = new Set<string>([code]);
  const result: string[] = [];
  const queue: string[] = [code];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    const subject = findSubject(career, current);
    if (!subject) continue;
    for (const pre of directPrereqCodes(subject)) {
      if (visited.has(pre)) continue;
      visited.add(pre);
      result.push(pre);
      queue.push(pre);
    }
  }
  return result;
}

/** Ancestros (correlativas directas e indirectas) y descendientes (dependientes) de una materia. */
export function relatedCodes(
  career: Career,
  code: string,
): { ancestors: Set<string>; descendants: Set<string> } {
  return {
    ancestors: new Set(transitivePrereqCodes(career, code)),
    descendants: new Set(transitiveUnlocks(career, code).map((d) => d.subject.code)),
  };
}

/** Una correlativa: `from` es requisito de `to`. */
export interface Edge {
  from: string;
  to: string;
}

/** Todas las aristas del grafo de correlativas (sin repetidos), de requisito a dependiente. */
export function dependencyEdges(career: Career): Edge[] {
  const seen = new Set<string>();
  const edges: Edge[] = [];
  for (const subject of allSubjects(career)) {
    for (const from of directPrereqCodes(subject)) {
      const id = `${from}>${subject.code}`;
      if (seen.has(id)) continue;
      seen.add(id);
      edges.push({ from, to: subject.code });
    }
  }
  return edges;
}
