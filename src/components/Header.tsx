import { useEffect, useRef, useState } from 'react';
import type { VisualState } from '../engine';
import { Icon } from './icons';

interface Props {
  careers: { id: string; name: string }[];
  careerId: string;
  planName: string;
  onCareerChange: (id: string) => void;
  approved: number;
  total: number;
  percent: number;
  counts: Record<VisualState, number>;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onReset: () => void;
}

export default function Header(props: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const nextTheme = props.theme === 'dark' ? 'claro' : 'oscuro';

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const { aprobada, cursando, disponible } = props.counts;

  return (
    <header className="border-b border-border bg-surface">
      <div className="px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-fg shadow-card sm:h-10 sm:w-10"
              aria-hidden="true"
            >
              <Icon name="branch" className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight sm:text-xl">Mapa de Correlativas</h1>
              {props.careers.length > 1 ? (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted sm:text-sm">
                  <label className="flex items-center gap-1.5">
                    <span className="sr-only">Carrera</span>
                    <select
                      value={props.careerId}
                      onChange={(e) => props.onCareerChange(e.target.value)}
                      className="min-h-[44px] max-w-[16rem] truncate rounded-md border border-border-strong bg-surface px-2 py-1 text-fg md:min-h-0 md:py-0.5"
                    >
                      {props.careers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span aria-hidden="true">·</span>
                  <span>{props.planName}</span>
                </div>
              ) : (
                <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted sm:text-sm">
                  {props.careers[0]?.name} · {props.planName}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button type="button" className="btn !px-3 !py-1.5 text-xs sm:text-sm" onClick={props.onExport}>
              Exportar
            </button>
            <button
              type="button"
              className="btn !px-3 !py-1.5 text-xs sm:text-sm"
              onClick={() => fileRef.current?.click()}
            >
              Importar
            </button>

            <div ref={menuRef} className="relative">
              <button
                type="button"
                className="btn-icon"
                aria-label="Más acciones"
                title="Más acciones"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                <Icon name="dots" className="h-4 w-4" />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Más acciones"
                  className="anim-pop absolute right-0 top-full z-50 mt-1.5 w-48 rounded-xl border border-border bg-surface p-1.5 shadow-pop"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      props.onReset();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-danger transition hover:bg-danger-bg md:min-h-0"
                  >
                    <Icon name="x" className="h-4 w-4" />
                    Reiniciar progreso…
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn-icon"
              onClick={props.onToggleTheme}
              aria-label={`Cambiar a tema ${nextTheme}`}
              title={`Cambiar a tema ${nextTheme}`}
            >
              <Icon name={props.theme === 'dark' ? 'sun' : 'moon'} className="h-4 w-4" />
            </button>

            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              tabIndex={-1}
              aria-label="Archivo de progreso a importar"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) props.onImportFile(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div className="mt-3 sm:mt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs sm:text-sm">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span className="font-medium">
                <span className="text-sm font-semibold tabular-nums sm:text-lg">{props.approved}</span>
                <span className="text-muted"> / {props.total} créditos aprobados</span>
              </span>
              <span className="hidden text-border-strong sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="tabular-nums text-muted">
                {aprobada} {aprobada === 1 ? 'aprobada' : 'aprobadas'} · {cursando} cursando · {disponible}{' '}
                {disponible === 1 ? 'disponible' : 'disponibles'}
              </span>
            </div>
            <span className="font-semibold tabular-nums">{props.percent.toLocaleString('es-AR')} %</span>
          </div>
          <div
            role="progressbar"
            aria-label="Créditos aprobados"
            aria-valuemin={0}
            aria-valuemax={props.total}
            aria-valuenow={props.approved}
            aria-valuetext={`${props.approved} de ${props.total} créditos, ${props.percent} por ciento`}
            className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2 sm:mt-2"
          >
            <div
              className="h-full rounded-full bg-st-aprobada-border transition-[width] duration-700 ease-out"
              style={{ width: `${props.percent}%` }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
