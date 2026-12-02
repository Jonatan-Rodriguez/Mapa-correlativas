import { useEffect, useRef, useState } from 'react';
import type { VisualState } from '../engine';
import ProgressRing from './ProgressRing';
import { Icon } from './icons';

interface Props {
  careers: { id: string; name: string }[];
  careerId: string;
  planName: string;
  onCareerChange: (id: string) => void;
  approvedSubjects: number;
  totalSubjects: number;
  approvedCredits: number;
  totalCredits: number;
  creditsPercent: number;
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
  const remainingSubjects = Math.max(0, props.totalSubjects - props.approvedSubjects);
  const subjectsPct =
    props.totalSubjects === 0 ? 0 : Math.round((props.approvedSubjects / props.totalSubjects) * 100);
  const remainingLabel =
    remainingSubjects === 0
      ? 'Todas las materias aprobadas'
      : remainingSubjects === 1
        ? 'Falta 1 materia'
        : `Faltan ${remainingSubjects} materias`;

  return (
    <header className="relative z-[35] border-b border-border bg-surface">
      <div className="px-4 py-3 sm:px-6 md:py-4">
        {/* Fila superior: en mobile solo título, menú ⋯ y toggle de tema; en escritorio también Exportar e Importar */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-fg shadow-card md:h-10 md:w-10"
              aria-hidden="true"
            >
              <Icon name="branch" className="h-4 w-4 md:h-5 md:w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight md:text-xl">Mapa de Correlativas</h1>
              {props.careers.length > 1 ? (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted md:text-sm">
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
                <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted md:text-sm">
                  {props.careers[0]?.name} · {props.planName}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
            <button type="button" className="btn !hidden !px-3 !py-1.5 md:!inline-flex" onClick={props.onExport}>
              Exportar
            </button>
            <button
              type="button"
              className="btn !hidden !px-3 !py-1.5 md:!inline-flex"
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
                  className="anim-pop absolute right-0 top-full z-50 mt-1.5 w-52 rounded-xl border border-border bg-surface p-1.5 shadow-pop"
                >
                  <div className="mb-1 border-b border-border pb-1 md:hidden">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        props.onExport();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-fg transition hover:bg-surface-2"
                    >
                      <Icon name="download" className="h-4 w-4 text-muted" />
                      Exportar progreso
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        fileRef.current?.click();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-fg transition hover:bg-surface-2"
                    >
                      <Icon name="upload" className="h-4 w-4 text-muted" />
                      Importar progreso
                    </button>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      props.onReset();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-danger transition hover:bg-danger-bg md:min-h-0"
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

        {/* Franja inferior: en escritorio 2 columnas (barra de materias | línea vertical | anillo de créditos);
            en mobile barra a ancho completo arriba y fila compacta del anillo debajo */}
        <div className="mt-3 grid grid-cols-1 gap-3 md:mt-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs sm:text-sm">
              <span>
                <span className="font-medium text-fg">Materias aprobadas</span>{' '}
                <span className="ml-1 tabular-nums text-muted">
                  <strong className="font-bold text-fg">{props.approvedSubjects}</strong> / {props.totalSubjects}
                </span>
              </span>
              <span className="text-xs tabular-nums text-muted">{remainingLabel}</span>
            </div>
            <div
              role="progressbar"
              aria-label="Materias aprobadas"
              aria-valuemin={0}
              aria-valuemax={props.totalSubjects}
              aria-valuenow={props.approvedSubjects}
              className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-2"
            >
              <div
                className="h-full rounded-full bg-st-aprobada-border transition-[width] duration-500 ease-out motion-reduce:transition-none"
                style={{ width: `${subjectsPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-3 border-t border-border/70 pt-2.5 md:border-l md:border-t-0 md:border-border md:pl-6 md:pt-0">
            <ProgressRing
              approved={props.approvedCredits}
              total={props.totalCredits}
              percent={props.creditsPercent}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium leading-snug">
                <span className="text-base font-bold tabular-nums">{props.approvedCredits}</span>
                <span className="text-muted"> / {props.totalCredits} créditos aprobados</span>
              </p>
              <p className="mt-0.5 text-xs tabular-nums text-muted">
                {aprobada} {aprobada === 1 ? 'aprobada' : 'aprobadas'} · {cursando} cursando · {disponible}{' '}
                {disponible === 1 ? 'disponible' : 'disponibles'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
