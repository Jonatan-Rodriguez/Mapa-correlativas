import type { Subject, SubjectView } from '../engine';
import { Icon, StateIcon } from './icons';
import { DIMMED_CARD_CLASS, STATE_CLASS, STATE_LABEL, STATE_MUTED_CLASS } from './meta';

interface Props {
  cardKey: string;
  subject: Subject;
  view: SubjectView;
  selected: boolean;
  dimmed: boolean;
  compact?: boolean;
  onSelect: () => void;
  onHover?: (on: boolean) => void;
}

export default function SubjectCard({
  cardKey,
  subject,
  view,
  selected,
  dimmed,
  compact = false,
  onSelect,
  onHover,
}: Props) {
  const label = STATE_LABEL[view.state];
  const rendir = view.state === 'regular' && view.canRendir;
  const surfaceClass = dimmed ? DIMMED_CARD_CLASS : STATE_CLASS[view.state];
  const metaClass = dimmed ? 'text-dim-fg' : STATE_MUTED_CLASS[view.state];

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
      data-col={subject.cuatrimestre}
      data-dimmed={dimmed ? 'true' : undefined}
      onClick={onSelect}
      onMouseEnter={onHover ? () => onHover(true) : undefined}
      onMouseLeave={onHover ? () => onHover(false) : undefined}
      onFocus={onHover ? () => onHover(true) : undefined}
      onBlur={onHover ? () => onHover(false) : undefined}
      aria-pressed={selected}
      aria-label={`${subject.name}, código ${subject.code}, ${subject.credits} créditos. Estado: ${label}${
        rendir ? ', ya podés rendir' : ''
      }${view.inconsistent ? ', inconsistente con las correlativas' : ''}`}
      className={`relative z-20 flex w-full flex-col justify-between border text-left transition-colors duration-150 hover:shadow-pop ${sizeClass} ${surfaceClass} ${
        selected ? 'ring-2 ring-accent ring-offset-2 ring-offset-year-bg' : ''
      }`}
    >
      <div className="card-normal-face min-w-0">
        <span className={`flex items-center justify-between gap-1 text-[11px] font-medium leading-tight ${metaClass}`}>
          <span className="tabular-nums">Cód. {subject.code}</span>
          <span className="shrink-0 tabular-nums">{subject.credits} cr.</span>
        </span>
        <span
          className={
            compact
              ? 'mt-1 block break-words text-[13px] font-semibold leading-[1.28] tracking-[-0.01em]'
              : 'mt-1.5 block text-[15px] font-semibold leading-snug tracking-[-0.01em]'
          }
        >
          {subject.name}
        </span>
      </div>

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
        {rendir && !dimmed && (
          <span className={`${chipBase} !bg-accent !text-accent-fg`}>
            {compact ? 'Rendir' : 'Puede rendir'}
          </span>
        )}
        {rendir && dimmed && (
          <span className={`${chipBase} bg-border/60 text-dim-fg`}>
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

      {/* Vista para zoom semántico (< 0.65): código >= 10 px en pantalla + ícono de estado */}
      <span
        aria-hidden="true"
        className="card-semantic-face pointer-events-none absolute inset-0 hidden items-center justify-center gap-2 px-2"
      >
        <span className="text-[28px] font-bold leading-none tabular-nums">{subject.code}</span>
        <StateIcon state={view.state} className="h-6 w-6" />
      </span>
    </button>
  );
}
