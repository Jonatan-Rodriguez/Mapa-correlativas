import type { MobileMapMode } from '../store/storage';
import { Icon } from './icons';

export type View = 'mapa' | 'lista';

const TABS: { id: View; label: string; icon: 'map' | 'list' }[] = [
  { id: 'mapa', label: 'Mapa', icon: 'map' },
  { id: 'lista', label: '¿Qué me puedo anotar?', icon: 'list' },
];

export default function ViewToggle({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return (
    <div
      role="group"
      aria-label="Vista"
      className="flex min-w-0 flex-1 rounded-xl border border-border bg-surface-2 p-1 md:inline-flex md:flex-none"
    >
      {TABS.map((tab) => {
        const active = view === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.id)}
            className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition duration-150 md:min-h-0 md:flex-none md:gap-2 md:px-3 md:text-sm ${
              active ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg'
            }`}
          >
            <Icon name={tab.icon} className="h-4 w-4" />
            <span className="truncate">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const MOBILE_MODES: { id: MobileMapMode; label: string }[] = [
  { id: 'anios', label: 'Por años' },
  { id: 'mapa', label: 'Mapa' },
];

/** Control segmentado "Por años | Mapa" exclusivo para mobile dentro de la pestaña Mapa. */
export function MobileMapModeToggle({
  mode,
  onChange,
}: {
  mode: MobileMapMode;
  onChange: (mode: MobileMapMode) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Modo de visualización del mapa"
      className="inline-flex rounded-xl border border-border bg-surface-2 p-0.5"
    >
      {MOBILE_MODES.map((item) => {
        const active = mode === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.id)}
            className={`inline-flex min-h-[44px] items-center justify-center rounded-[10px] px-3.5 py-1.5 text-xs font-medium transition duration-150 ${
              active ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
