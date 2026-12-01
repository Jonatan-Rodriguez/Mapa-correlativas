import { validateCareer } from '../engine';
import type { Career } from '../engine';

// Toma automáticamente todos los JSON de data/careers/. Para sumar una carrera, alcanza con agregar un archivo.
const modules = import.meta.glob<Career>('./careers/*.json', { eager: true, import: 'default' });

function load(): Career[] {
  const valid: Career[] = [];
  for (const [path, career] of Object.entries(modules)) {
    const errors = validateCareer(career);
    if (errors.length > 0) {
      console.error(`Carrera inválida (${path}):\n- ${errors.join('\n- ')}`);
      continue;
    }
    valid.push(career);
  }
  return valid.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export const careers: readonly Career[] = load();

export const DEFAULT_CAREER_ID = 'tuds';

export function getCareer(id: string): Career | undefined {
  return careers.find((c) => c.id === id);
}
