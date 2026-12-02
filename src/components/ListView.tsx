import { getSubjectView, readyToRendir, suggestions } from '../engine';
import type { Career, Progress, Slot, SlotChoices, Suggestion } from '../engine';
import { Icon, StateIcon } from './icons';
import { STATE_CLASS, STATE_LABEL, STATE_MUTED_CLASS, selectionForCode, selectionKey } from './meta';
import type { Selection } from './meta';

interface Props {
  career: Career;
  progress: Progress;
  choices: SlotChoices;
  selection: Selection | null;
  onSelect: (selection: Selection) => void;
}

export type GroupedListEntry =
  | { kind: 'subject'; suggestion: Suggestion }
  | { kind: 'slot'; slot: Slot; options: Suggestion[]; maxUnlocks: number; maxChain: number };

/**
 * Agrupa las opciones disponibles de un mismo slot no elegido en UNA sola entrada de optativa,
 * para que el total coincida siempre con el resumen del encabezado ("X disponibles").
 */
export function groupSuggestions(
  career: Career,
  list: Suggestion[],
  choices: SlotChoices,
): GroupedListEntry[] {
  const entries: GroupedListEntry[] = [];
  const groupedSlots = new Map<string, { slot: Slot; options: Suggestion[]; maxUnlocks: number; maxChain: number }>();

  for (const item of list) {
    if (item.slotId === null || choices[item.slotId] !== undefined) {
      entries.push({ kind: 'subject', suggestion: item });
      continue;
    }
    const existing = groupedSlots.get(item.slotId);
    if (existing) {
      existing.options.push(item);
      existing.maxUnlocks = Math.max(existing.maxUnlocks, item.unlocksCount);
      existing.maxChain = Math.max(existing.maxChain, item.chainCount);
      continue;
    }
    const slot = career.slots.find((s) => s.id === item.slotId);
    if (!slot) {
      entries.push({ kind: 'subject', suggestion: item });
      continue;
    }
    const group = {
      slot,
      options: [item],
      maxUnlocks: item.unlocksCount,
      maxChain: item.chainCount,
    };
    groupedSlots.set(item.slotId, group);
  }

  // Las entradas agrupadas de optativas van al final para que las tarjetas simples no dejen huecos en la grilla
  for (const group of groupedSlots.values()) {
    entries.push({ kind: 'slot', ...group });
  }

  return entries;
}

export default function ListView({ career, progress, choices, selection, onSelect }: Props) {
  const toRendir = groupSuggestions(career, readyToRendir(career, progress, choices), choices);
  const toCursar = groupSuggestions(career, suggestions(career, progress, choices), choices);
  const selectedKey = selection ? selectionKey(selection) : null;
  const gridCols = selection ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1 lg:grid-cols-2';

  const renderEntry = (entry: GroupedListEntry) => {
    if (entry.kind === 'subject') {
      const s = entry.suggestion;
      const view = getSubjectView(s.subject, progress);
      const target = selectionForCode(career, s.subject.code);
      const slot = s.slotId ? career.slots.find((x) => x.id === s.slotId) : undefined;
      const isSelected = selectedKey === selectionKey(target);

      return (
        <li key={s.subject.code}>
          <button
            type="button"
            onClick={() => onSelect(target)}
            aria-pressed={isSelected}
            className={`flex min-h-[44px] w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border p-3.5 text-left transition duration-150 hover:shadow-pop ${
              STATE_CLASS[view.state]
            } ${isSelected ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : ''}`}
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold leading-snug">{s.subject.name}</span>
              <span className={`mt-0.5 block text-xs ${STATE_MUTED_CLASS[view.state]}`}>
                <span className="tabular-nums">Cód. {s.subject.code}</span> · {s.subject.credits} créditos · Cuatrimestre{' '}
                {s.subject.cuatrimestre}
                {slot ? ` · Optativa (${slot.name})` : ''}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="chip">
                <StateIcon state={view.state} className="h-3.5 w-3.5" /> {STATE_LABEL[view.state]}
              </span>
              {s.unlocksCount > 0 && (
                <span className="chip" title={`Cadena completa: ${s.chainCount} materias`}>
                  <Icon name="branch" className="h-3.5 w-3.5" />
                  Desbloquea {s.unlocksCount} {s.unlocksCount === 1 ? 'materia' : 'materias'}
                </span>
              )}
            </span>
          </button>
        </li>
      );
    }

    const { slot, options, maxUnlocks, maxChain } = entry;
    const target: Selection = { kind: 'slot', id: slot.id };
    const isSelected = selectedKey === selectionKey(target);
    const firstState = getSubjectView(options[0].subject, progress).state;

    return (
      <li key={`slot:${slot.id}`} className="col-span-full">
        <div
          className={`rounded-xl border transition duration-150 hover:shadow-pop ${STATE_CLASS[firstState]} ${
            isSelected ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => onSelect(target)}
            aria-pressed={isSelected}
            className="flex min-h-[44px] w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3.5 text-left"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold leading-snug">{slot.name}</span>
              <span className={`mt-0.5 block text-xs ${STATE_MUTED_CLASS[firstState]}`}>
                Optativa · {slot.credits} créditos · Cuatrimestre {slot.cuatrimestre} ·{' '}
                <strong className="font-semibold">
                  {options.length} {options.length === 1 ? 'opción disponible' : 'opciones disponibles'}
                </strong>
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="chip">
                <StateIcon state={firstState} className="h-3.5 w-3.5" /> {STATE_LABEL[firstState]}
              </span>
              {maxUnlocks > 0 && (
                <span className="chip" title={`Hasta ${maxChain} materias en cadena según la opción`}>
                  <Icon name="branch" className="h-3.5 w-3.5" />
                  Hasta {maxUnlocks} {maxUnlocks === 1 ? 'materia' : 'materias'}
                </span>
              )}
            </span>
          </button>

          <details className="group border-t border-border/80">
            <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2 text-xs font-medium text-muted select-none hover:text-fg">
              <span>
                Ver {options.length === 1 ? 'la opción disponible' : `las ${options.length} opciones disponibles`}
              </span>
              <Icon
                name="chevron"
                className="h-4 w-4 transition-transform duration-150 group-open:rotate-90"
              />
            </summary>
            <ul className="grid grid-cols-1 gap-1 border-t border-border/60 px-2.5 py-2 sm:grid-cols-2">
              {options.map((opt) => (
                <li key={opt.subject.code}>
                  <button
                    type="button"
                    onClick={() => onSelect(target)}
                    className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition hover:bg-fg/5"
                  >
                    <span className="font-medium text-fg">{opt.subject.name}</span>
                    <span className="shrink-0 tabular-nums text-muted">
                      Cód. {opt.subject.code}
                      {opt.unlocksCount > 0 ? ` · desbloquea ${opt.unlocksCount}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </li>
    );
  };

  return (
    <div className="w-full space-y-8 px-4 pb-6 sm:px-6">
      <section aria-labelledby="lista-rendir">
        <h2 id="lista-rendir" className="text-lg font-semibold tracking-tight">
          Ya podés rendir <span className="text-muted">({toRendir.length})</span>
        </h2>
        <p className="mt-1 text-sm text-muted">Materias regulares con todas las correlativas aprobadas.</p>
        {toRendir.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-border-strong p-4 text-sm text-muted">
            Todavía no tenés materias listas para rendir. Cuando marques una materia como regular y apruebes sus
            correlativas, va a aparecer acá.
          </p>
        ) : (
          <ul className={`mt-4 grid items-start gap-3 ${gridCols}`}>{toRendir.map(renderEntry)}</ul>
        )}
      </section>

      <section aria-labelledby="lista-cursar">
        <h2 id="lista-cursar" className="text-lg font-semibold tracking-tight">
          Podés cursar <span className="text-muted">({toCursar.length})</span>
        </h2>
        <p className="mt-1 text-sm text-muted">
          Ordenadas por cuántas materias desbloquean: las primeras te abren más camino.
        </p>
        {toCursar.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-border-strong p-4 text-sm text-muted">
            No hay materias pendientes disponibles para cursar. Si ya terminaste, ¡felicitaciones! Si no, marcá como
            regulares las correlativas que te faltan para habilitar más materias.
          </p>
        ) : (
          <ul className={`mt-4 grid items-start gap-3 ${gridCols}`}>{toCursar.map(renderEntry)}</ul>
        )}
      </section>
    </div>
  );
}
