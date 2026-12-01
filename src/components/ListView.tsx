import { getSubjectView, readyToRendir, suggestions } from '../engine';
import type { Career, Progress, SlotChoices, Suggestion } from '../engine';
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

export default function ListView({ career, progress, choices, selection, onSelect }: Props) {
  const toRendir = readyToRendir(career, progress, choices);
  const toCursar = suggestions(career, progress, choices);
  const selectedKey = selection ? selectionKey(selection) : null;

  const renderRow = (s: Suggestion) => {
    const view = getSubjectView(s.subject, progress);
    const target = selectionForCode(career, s.subject.code);
    const slot = s.slotId ? career.slots.find((x) => x.id === s.slotId) : undefined;
    return (
      <li key={s.subject.code}>
        <button
          type="button"
          onClick={() => onSelect(target)}
          aria-pressed={selectedKey === selectionKey(target)}
          className={`flex min-h-[44px] w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border p-3.5 text-left transition duration-150 hover:shadow-pop ${
            STATE_CLASS[view.state]
          } ${selectedKey === selectionKey(target) ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : ''}`}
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
            {s.unlocksCount > 0 ? (
              <span className="chip" title={`Cadena completa: ${s.chainCount} materias`}>
                <Icon name="branch" className="h-3.5 w-3.5" />
                Desbloquea {s.unlocksCount} {s.unlocksCount === 1 ? 'materia' : 'materias'}
              </span>
            ) : (
              <span className="chip">No desbloquea otras</span>
            )}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-10 px-4 sm:px-6">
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
          <ul className="mt-4 space-y-2.5">{toRendir.map(renderRow)}</ul>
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
          <ul className="mt-4 space-y-2.5">{toCursar.map(renderRow)}</ul>
        )}
      </section>
    </div>
  );
}
