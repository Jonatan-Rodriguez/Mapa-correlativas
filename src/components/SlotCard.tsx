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
  compact?: boolean;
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
  compact = false,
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

  const sizeClass = compact
    ? 'min-h-[7.25rem] rounded-lg p-2.5'
    : 'min-h-[44px] rounded-xl p-3.5 md:min-h-[8.75rem]';

  const chipBase = compact
    ? 'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-tight'
    : 'chip';

  return (
    <button
      type="button"
      data-card={cardKey}
      data-col={slot.cuatrimestre}
      data-dimmed={dimmed ? 'true' : undefined}
      onClick={onSelect}
      onMouseEnter={onHover ? () => onHover(true) : undefined}
      onMouseLeave={onHover ? () => onHover(false) : undefined}
      onFocus={onHover ? () => onHover(true) : undefined}
      onBlur={onHover ? () => onHover(false) : undefined}
      aria-pressed={selected}
      aria-label={`${slot.name}, ${slot.credits} créditos. ${
        chosenName ? `Opción elegida: ${chosenName}, estado ${label}` : 'Todavía no elegiste una opción'
      }${view?.inconsistent ? ', inconsistente con las correlativas' : ''}`}
      className={`relative z-20 flex w-full flex-col justify-between border border-dashed text-left transition-colors duration-150 hover:shadow-pop ${sizeClass} ${surfaceClass} ${
        selected ? 'ring-2 ring-accent ring-offset-2 ring-offset-year-bg' : ''
      }`}
    >
      <div className="card-normal-face min-w-0">
        <span className={`flex items-center justify-between gap-1 text-[11px] font-medium leading-tight ${metaClass}`}>
          <span className="uppercase tracking-wider">Optativa</span>
          <span className="tabular-nums shrink-0">{slot.credits} cr.</span>
        </span>
        <span
          className={
            compact
              ? 'mt-1 block break-words text-[13px] font-semibold leading-[1.28] tracking-[-0.01em]'
              : 'mt-1.5 block text-[15px] font-semibold leading-snug tracking-[-0.01em]'
          }
        >
          {slot.name}
        </span>
        {chosenName && view && (
          <span className={`mt-1 block break-words ${compact ? 'text-[11px] leading-snug' : 'text-xs'} ${metaClass}`}>
            <span className="tabular-nums">Cód. {chosenCode}</span> · {chosenName}
          </span>
        )}
      </div>

      {chosenName && view ? (
        <span className={`card-normal-face ${compact ? 'mt-2 gap-1' : 'mt-3 gap-1.5'} flex flex-wrap`}>
          <span
            className={
              dimmed
                ? `${chipBase} bg-border/60 text-dim-fg`
                : compact
                  ? `${chipBase} bg-fg/10`
                  : 'chip'
            }
          >
            <StateIcon state={view.state} className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} /> {label}
          </span>
          {view.state === 'regular' && view.canRendir && !dimmed && (
            <span className={`${chipBase} !bg-accent !text-accent-fg`}>
              {compact ? 'Rendir' : 'Puede rendir'}
            </span>
          )}
          {view.inconsistent && (
            <span className={`${chipBase} border border-danger-border !bg-danger-bg !text-danger-fg`}>
              <Icon name="alert" className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />{' '}
              {compact ? 'Inconsist.' : 'Inconsistente'}
            </span>
          )}
        </span>
      ) : (
        <span className={`card-normal-face ${compact ? 'mt-2' : 'mt-3'} flex`}>
          <span
            className={
              dimmed
                ? `${chipBase} bg-border/60 text-dim-fg`
                : `${chipBase} !bg-accent-soft !text-accent-soft-fg`
            }
          >
            <Icon name="branch" className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />{' '}
            {compact ? 'Elegir opción' : 'Elegir una opción'}
          </span>
        </span>
      )}

      {/* Vista para zoom semántico (< 0.65): código >= 10 px en pantalla + ícono */}
      <span
        aria-hidden="true"
        className="card-semantic-face pointer-events-none absolute inset-0 hidden items-center justify-center gap-2 px-2"
      >
        <span className="text-[28px] font-bold leading-none tabular-nums">{chosenCode ?? slot.id}</span>
        {view ? <StateIcon state={view.state} className="h-6 w-6" /> : <Icon name="branch" className="h-6 w-6" />}
      </span>
    </button>
  );
}
