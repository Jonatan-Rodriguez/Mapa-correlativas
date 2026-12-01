import type { Slot, SubjectView } from '../engine';
import { Icon, StateIcon } from './icons';
import { DIMMED_CARD_CLASS, STATE_CLASS, STATE_LABEL, STATE_MUTED_CLASS } from './meta';

interface Props {
  cardKey: string;
  slot: Slot;
  chosenName: string | null;
  chosenCode: string | null;
  view: SubjectView | null;
  selected: boolean;
  dimmed: boolean;
  onSelect: () => void;
  onHover?: (on: boolean) => void;
}

export default function SlotCard({
  cardKey,
  slot,
  chosenName,
  chosenCode,
  view,
  selected,
  dimmed,
  onSelect,
  onHover,
}: Props) {
  const label = view ? STATE_LABEL[view.state] : null;
  const surfaceClass = dimmed
    ? DIMMED_CARD_CLASS
    : view
      ? STATE_CLASS[view.state]
      : 'border-border-strong bg-surface text-fg shadow-card hover:border-accent/60';
  const metaClass = dimmed ? 'text-dim-fg' : view ? STATE_MUTED_CLASS[view.state] : 'text-muted';

  return (
    <button
      type="button"
      data-card={cardKey}
      data-col={slot.cuatrimestre}
      onClick={onSelect}
      onMouseEnter={onHover ? () => onHover(true) : undefined}
      onMouseLeave={onHover ? () => onHover(false) : undefined}
      onFocus={onHover ? () => onHover(true) : undefined}
      onBlur={onHover ? () => onHover(false) : undefined}
      aria-pressed={selected}
      aria-label={`${slot.name}, ${slot.credits} créditos. ${
        chosenName ? `Opción elegida: ${chosenName}, estado ${label}` : 'Todavía no elegiste una opción'
      }${view?.inconsistent ? ', inconsistente con las correlativas' : ''}`}
      className={`relative z-20 flex min-h-[44px] w-full flex-col justify-between rounded-xl border border-dashed p-3.5 text-left transition-colors duration-150 hover:shadow-pop md:min-h-[8.75rem] ${surfaceClass} ${
        selected ? 'ring-2 ring-accent ring-offset-2 ring-offset-year-bg' : ''
      }`}
    >
      <div>
        <span className={`flex items-center justify-between text-[11px] font-medium ${metaClass}`}>
          <span className="uppercase tracking-wider">Optativa</span>
          <span className="tabular-nums">{slot.credits} cr.</span>
        </span>
        <span className="mt-1.5 block text-[15px] font-semibold leading-snug tracking-[-0.01em]">{slot.name}</span>
        {chosenName && view && (
          <span className={`mt-1 block text-xs ${metaClass}`}>
            <span className="tabular-nums">Cód. {chosenCode}</span> · {chosenName}
          </span>
        )}
      </div>

      {chosenName && view ? (
        <span className="mt-3 flex flex-wrap gap-1.5">
          <span
            className={
              dimmed
                ? 'inline-flex items-center gap-1 rounded-full bg-border/60 px-2 py-0.5 text-xs font-medium text-dim-fg'
                : 'chip'
            }
          >
            <StateIcon state={view.state} className="h-3.5 w-3.5" /> {label}
          </span>
          {view.state === 'regular' && view.canRendir && !dimmed && (
            <span className="chip !bg-accent !text-accent-fg">Puede rendir</span>
          )}
          {view.inconsistent && (
            <span className="chip !border !border-danger-border !bg-danger-bg !text-danger-fg">
              <Icon name="alert" className="h-3.5 w-3.5" /> Inconsistente
            </span>
          )}
        </span>
      ) : (
        <span className="mt-3 flex">
          <span
            className={
              dimmed
                ? 'inline-flex items-center gap-1 rounded-full bg-border/60 px-2 py-0.5 text-xs font-medium text-dim-fg'
                : 'chip !bg-accent-soft !text-accent-soft-fg'
            }
          >
            <Icon name="branch" className="h-3.5 w-3.5" /> Elegir una opción
          </span>
        </span>
      )}
    </button>
  );
}
