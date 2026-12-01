import { Icon } from './icons';

export type NoticeKind = 'info' | 'warning' | 'error';

export interface Notice {
  id: number;
  kind: NoticeKind;
  title: string;
  details?: string[];
}

const STYLES: Record<NoticeKind, string> = {
  info: 'border-st-aprobada-border bg-st-aprobada-bg text-st-aprobada-fg',
  warning: 'border-st-cursando-border bg-st-cursando-bg text-st-cursando-fg',
  error: 'border-danger-border bg-danger-bg text-danger-fg',
};

export default function Notices({ notices, onDismiss }: { notices: Notice[]; onDismiss: (id: number) => void }) {
  if (notices.length === 0) return null;
  return (
    <div className="space-y-2 px-4 pt-3 sm:px-6">
      {notices.map((n) => (
        <div
          key={n.id}
          role={n.kind === 'error' ? 'alert' : 'status'}
          className={`anim-pop flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${STYLES[n.kind]}`}
        >
          <div className="flex items-start gap-2.5">
            <Icon name={n.kind === 'info' ? 'check' : 'alert'} className="mt-0.5 h-4 w-4" />
            <div>
              <p className="font-medium">{n.title}</p>
              {n.details && (
                <ul className="mt-1 list-disc pl-5">
                  {n.details.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(n.id)}
            aria-label="Cerrar aviso"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md p-1 transition hover:bg-fg/10 md:min-h-0 md:min-w-0"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
