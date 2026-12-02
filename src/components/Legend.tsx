import { useEffect, useId, useRef, useState } from 'react';
import { Icon, StateIcon } from './icons';
import { STATE_CLASS, STATE_HINT, STATE_LABEL, STATE_ORDER } from './meta';

/**
 * Botón de Leyenda (ícono ⓘ en mobile, ícono + texto en escritorio) que abre un popover
 * accesible con los 7 estados y sus descripciones.
 */
export function LegendPopoverButton() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const popoverId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        className="btn-icon md:w-auto md:gap-2 md:px-3 md:py-1.5 md:text-xs md:font-medium lg:text-sm"
        aria-label="Leyenda"
        title="Leyenda"
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="info" className="h-4 w-4 text-muted" />
        <span className="hidden md:inline">Leyenda</span>
      </button>

      {open && (
        <div
          id={popoverId}
          role="dialog"
          aria-label="Leyenda de estados y correlativas"
          className="anim-pop absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-4 shadow-pop"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Estados (7)</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar leyenda"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-1 text-muted transition hover:bg-surface-2 hover:text-fg md:min-h-0 md:min-w-0"
            >
              <Icon name="x" className="h-4 w-4" />
            </button>
          </div>

          <ul className="mt-2 space-y-2.5 text-xs">
            {STATE_ORDER.map((state) => (
              <li key={state} className="flex items-center justify-between gap-3">
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 font-medium !shadow-none ${STATE_CLASS[state]}`}
                >
                  <StateIcon state={state} className="h-3.5 w-3.5" />
                  {STATE_LABEL[state]}
                </span>
                <span className="text-right text-muted">{STATE_HINT[state]}</span>
              </li>
            ))}
            <li className="flex items-center justify-between gap-3 border-t border-border pt-2.5">
              <span className="chip shrink-0 !bg-accent !text-accent-fg">Puede rendir</span>
              <span className="text-right text-muted">Regular con correlativas aprobadas</span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="chip shrink-0 !border !border-danger-border !bg-danger-bg !text-danger-fg">
                <Icon name="alert" className="h-3.5 w-3.5" /> Inconsistente
              </span>
              <span className="text-right text-muted">No coincide con sus correlativas</span>
            </li>
          </ul>

          <div className="mt-3.5 border-t border-border pt-3 text-xs">
            <p className="font-semibold uppercase tracking-[0.12em] text-muted">Flechas de correlativas</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <ArrowSample kind="in" label="Necesita (correlativas)" />
              <ArrowSample kind="out" label="Desbloquea" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ArrowLegend({ className = '' }: { className?: string }) {
  return (
    <div aria-label="Colores de flechas de correlativas" className={`flex items-center gap-x-3 text-xs ${className}`}>
      <ArrowSample kind="in" label="Necesita" />
      <ArrowSample kind="out" label="Desbloquea" />
    </div>
  );
}

function ArrowSample({ kind, label }: { kind: 'in' | 'out'; label: string }) {
  const color = kind === 'in' ? 'rgb(var(--arrow-in))' : 'rgb(var(--arrow-out))';
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg">
      <svg viewBox="0 0 26 10" className="h-2.5 w-6 shrink-0" aria-hidden="true">
        <path d="M1 5 H20" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M18 1.5 L24.5 5 L18 8.5 z" fill={color} />
      </svg>
      <span>{label}</span>
    </span>
  );
}

/**
 * Fila compacta de escritorio con los 5 chips de estado (ocultos en mobile) y la mini leyenda condicional.
 */
export default function Legend({ showArrowLegend = false }: { showArrowLegend?: boolean }) {
  return (
    <div className="hidden flex-wrap items-center gap-x-4 gap-y-2 md:flex">
      <section aria-label="Estados de materias">
        <ul className="flex flex-wrap items-center gap-1.5 text-xs">
          {STATE_ORDER.map((state) => (
            <li key={state}>
              <span
                title={STATE_HINT[state]}
                className={`inline-flex cursor-default items-center gap-1 rounded-md border px-2 py-0.5 font-medium !shadow-none ${STATE_CLASS[state]}`}
              >
                <StateIcon state={state} className="h-3.5 w-3.5" />
                {STATE_LABEL[state]}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {showArrowLegend && <ArrowLegend className="border-l border-border-strong pl-3" />}
    </div>
  );
}
