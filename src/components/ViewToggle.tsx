import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import type { MobileMapMode } from '../store/storage';
import { Icon } from './icons';

export type View = 'mapa' | 'lista';

export const PRIMARY_TABS: readonly { id: View; label: string; icon: 'map' | 'list' }[] = [
  { id: 'mapa', label: 'Mi carrera', icon: 'map' },
  { id: 'lista', label: '¿Qué me puedo anotar?', icon: 'list' },
];

export function tabIdFor(view: View): string {
  return view === 'mapa' ? 'tab-mi-carrera' : 'tab-anotarme';
}

export function panelIdFor(view: View): string {
  return view === 'mapa' ? 'panel-mi-carrera' : 'panel-anotarme';
}

/** Calcula la pestaña siguiente según las teclas estándar WAI-ARIA (flechas, Home y End). */
export function nextViewOnTabKey(current: View, key: string): View | null {
  const idx = PRIMARY_TABS.findIndex((t) => t.id === current);
  if (idx < 0) return null;
  if (key === 'ArrowRight') return PRIMARY_TABS[(idx + 1) % PRIMARY_TABS.length].id;
  if (key === 'ArrowLeft') return PRIMARY_TABS[(idx - 1 + PRIMARY_TABS.length) % PRIMARY_TABS.length].id;
  if (key === 'Home') return PRIMARY_TABS[0].id;
  if (key === 'End') return PRIMARY_TABS[PRIMARY_TABS.length - 1].id;
  return null;
}

/**
 * Pestañas principales estilo navegador/carpeta alineadas a la izquierda sobre la línea base de 1 px.
 * La pestaña activa toma `bg-bg` y `-mb-px` para fundirse con el panel de contenido debajo.
 */
export default function ViewToggle({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  const tabRefs = useRef<Record<View, HTMLButtonElement | null>>({ mapa: null, lista: null });

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, current: View) => {
    const next = nextViewOnTabKey(current, e.key);
    if (!next) return;
    e.preventDefault();
    if (next !== view) onChange(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Vistas principales"
      className="flex min-w-0 items-end gap-1 self-end pt-1"
    >
      {PRIMARY_TABS.map((tab) => {
        const active = view === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={tabIdFor(tab.id)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={panelIdFor(tab.id)}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, tab.id)}
            className={`relative inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-t-xl border-x border-t px-2.5 text-xs transition-colors duration-150 focus-visible:-outline-offset-2 sm:gap-2 sm:px-4 sm:text-sm ${
              active
                ? '-mb-px min-h-[45px] overflow-hidden border-border bg-bg pb-[calc(0.5rem+1px)] pt-2 font-semibold text-fg'
                : 'min-h-[44px] border-transparent bg-transparent py-2 font-medium text-muted hover:bg-surface/75 hover:text-fg dark:hover:bg-surface-2/80'
            }`}
          >
            {active && (
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-accent" />
            )}
            <Icon name={tab.icon} className={`h-4 w-4 ${active ? 'text-accent' : ''}`} />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export const MOBILE_MAP_MODES: readonly { id: MobileMapMode; label: string; icon: 'list' | 'nodes' }[] = [
  { id: 'anios', label: 'Por años', icon: 'list' },
  { id: 'mapa', label: 'Mapa de rutas', icon: 'nodes' },
];

/**
 * Interruptor secundario exclusivo para mobile dentro de "Mi carrera": "Por años | Mapa de rutas".
 * Usa estilo neutro (sin relleno de acento en la opción activa) para distinguirse de las pestañas principales.
 */
export function MobileMapModeToggle({
  mode,
  showNewBadge,
  onChange,
}: {
  mode: MobileMapMode;
  showNewBadge: boolean;
  onChange: (mode: MobileMapMode) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Modo de visualización de Mi carrera"
      className="inline-flex max-w-full items-center rounded-xl border border-border bg-surface-2 p-0.5 dark:bg-surface"
    >
      {MOBILE_MAP_MODES.map((item) => {
        const active = mode === item.id;
        const isNew = item.id === 'mapa' && showNewBadge && !active;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.id)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs transition duration-150 ${
              active
                ? 'bg-surface font-semibold text-fg shadow-card ring-1 ring-border dark:bg-surface-2 dark:ring-border-strong'
                : 'font-medium text-muted hover:text-fg'
            }`}
          >
            <Icon name={item.icon} className="h-3.5 w-3.5" />
            <span>{item.label}</span>
            {isNew && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-semibold leading-none text-fg ring-1 ring-border-strong dark:bg-surface-2">
                <span className="h-1.5 w-1.5 rounded-full bg-accent motion-safe:animate-pulse" aria-hidden="true" />
                <span>Nuevo</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
