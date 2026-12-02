import { describe, expect, it } from 'vitest';
import { countByState, suggestions } from '../engine';
import type { Career, Progress } from '../engine';
import tuds from '../data/careers/tuds.json';
import { groupSuggestions } from './ListView';

const career = tuds as Career;

describe('groupSuggestions en ListView', () => {
  it('unifica las opciones del slot no elegido en 1 entrada y coincide con "disponibles" del encabezado', () => {
    // Caso de las capturas: 8 obligatorias disponibles + 5 opciones del slot = 13 sin agrupar, pero 9 al agrupar
    const p: Progress = {
      '1700': 'aprobada',
      '1701': 'aprobada',
      '1702': 'aprobada',
      '1703': 'aprobada',
      '1704': 'regular',
      '592': 'aprobada',
      '591': 'aprobada',
      '3': 'aprobada',
    };
    const raw = suggestions(career, p, {});
    expect(raw).toHaveLength(13);

    const grouped = groupSuggestions(career, raw, {});
    expect(grouped).toHaveLength(9);
    expect(grouped).toHaveLength(countByState(career, p, {}).disponible);

    const slotEntry = grouped.find((e) => e.kind === 'slot');
    expect(slotEntry?.kind === 'slot' && slotEntry.options).toHaveLength(5);
  });

  it('coincide con countByState.disponible también en estado vacío y con opción de slot elegida', () => {
    expect(groupSuggestions(career, suggestions(career, {}, {}), {})).toHaveLength(
      countByState(career, {}, {}).disponible,
    );

    const choices = { '1740': '1850' };
    expect(groupSuggestions(career, suggestions(career, {}, choices), choices)).toHaveLength(
      countByState(career, {}, choices).disponible,
    );
  });
});
