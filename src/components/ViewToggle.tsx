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
            className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition duration-150 md:min-h-0 md:flex-none md:gap-2 md:px-3 md:text-sm ${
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
