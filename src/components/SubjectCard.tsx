import type { Subject, SubjectView } from '../engine';
import { Icon, StateIcon } from './icons';
import { DIMMED_CARD_CLASS, STATE_CLASS, STATE_LABEL, STATE_MUTED_CLASS } from './meta';

interface Props {
  cardKey: string;
  subject: Subject;
  view: SubjectView;
  selected: boolean;
  dimmed: boolean;
  onSelect: () => void;
  onHover?: (on: boolean) => void;
}

export default function SubjectCard({ cardKey, subject, view, selected, dimmed, onSelect, onHover }: Props) {
  const label = STATE_LABEL[view.state];
  const rendir = view.state === 'regular' && view.canRendir;
  const surfaceClass = dimmed ? DIMMED_CARD_CLASS : STATE_CLASS[view.state];
  const metaClass = dimmed ? 'text-dim-fg' : STATE_MUTED_CLASS[view.state];

  return (
    <button
      type="button"
      data-card={cardKey}
      data-col={subject.cuatrimestre}
      onClick={onSelect}
      onMouseEnter={onHover ? () => onHover(true) : undefined}
      onMouseLeave={onHover ? () => onHover(false) : undefined}
      onFocus={onHover ? () => onHover(true) : undefined}
      onBlur={onHover ? () => onHover(false) : undefined}
      aria-pressed={selected}
      aria-label={`${subject.name}, código ${subject.code}, ${subject.credits} créditos. Estado: ${label}${
        rendir ? ', ya podés rendir' : ''
      }${view.inconsistent ? ', inconsistente con las correlativas' : ''}`}
      className={`relative z-20 flex min-h-[44px] w-full flex-col justify-between rounded-xl border p-3.5 text-left transition-colors duration-150 hover:shadow-pop md:min-h-[8.75rem] ${surfaceClass} ${
        selected ? 'ring-2 ring-accent ring-offset-2 ring-offset-year-bg' : ''
      }`}
    >
      <div>
        <span className={`flex items-center justify-between text-[11px] font-medium ${metaClass}`}>
          <span className="tabular-nums">Cód. {subject.code}</span>
          <span className="tabular-nums">{subject.credits} cr.</span>
        </span>
        <span className="mt-1.5 block text-[15px] font-semibold leading-snug tracking-[-0.01em]">{subject.name}</span>
      </div>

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
        {rendir && !dimmed && <span className="chip !bg-accent !text-accent-fg">Puede rendir</span>}
        {rendir && dimmed && (
          <span className="inline-flex items-center gap-1 rounded-full bg-border/60 px-2 py-0.5 text-xs font-medium text-dim-fg">
            Puede rendir
          </span>
        )}
        {view.inconsistent && (
          <span className="chip !border !border-danger-border !bg-danger-bg !text-danger-fg">
            <Icon name="alert" className="h-3.5 w-3.5" /> Inconsistente
          </span>
        )}
      </span>
    </button>
  );
}
