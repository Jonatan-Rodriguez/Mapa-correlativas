import { Icon } from './icons';

interface Props {
  careerName: string;
  approved: number;
  total: number;
  percent: number;
}

/** Nombre genérico de meta a partir del tipo de carrera, sin inventar el título otorgado. */
function goalTitle(careerName: string): string {
  const trimmed = careerName.trim();
  if (/^tecnicatura\b/i.test(trimmed)) return 'Tecnicatura completa';
  if (/^ingenier[íi]a\b/i.test(trimmed)) return 'Ingeniería completa';
  if (/^licenciatura\b/i.test(trimmed)) return 'Licenciatura completa';
  return 'Plan completo';
}

export default function GoalCard({ careerName, approved, total, percent }: Props) {
  const done = total > 0 && approved >= total;
  const remaining = Math.max(0, total - approved);
  const clamped = Math.max(0, Math.min(100, percent));

  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const title = goalTitle(careerName);

  return (
    <div
      role="region"
      aria-label={`Meta: ${title}, ${approved} de ${total} créditos aprobados`}
      className={`relative z-20 flex flex-1 flex-col items-center justify-center rounded-xl border p-4 text-center ${
        done
          ? 'border-st-aprobada-border bg-st-aprobada-bg text-st-aprobada-fg'
          : 'border-dashed border-border-strong bg-surface text-fg'
      }`}
    >
      <div className="relative grid h-20 w-20 place-items-center">
        <svg viewBox="0 0 72 72" className="h-20 w-20 -rotate-90" aria-hidden="true">
          <circle
            cx="36"
            cy="36"
            r={radius}
            fill="none"
            stroke="rgb(var(--border))"
            strokeWidth="6"
          />
          <circle
            cx="36"
            cy="36"
            r={radius}
            fill="none"
            stroke="rgb(var(--st-aprobada-border))"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 0.6s ease-out' }}
          />
        </svg>
        <span className="absolute text-sm font-bold tabular-nums">
          {done ? <Icon name="check" className="h-5 w-5" /> : `${Math.round(clamped)} %`}
        </span>
      </div>

      <p className="mt-2.5 text-sm font-semibold leading-snug">
        {title} · <span className="tabular-nums">{total} créditos</span>
      </p>
      <p className={`mt-1 text-xs tabular-nums ${done ? 'text-st-aprobada-muted' : 'text-muted'}`}>
        {done
          ? 'Completaste todos los créditos del plan'
          : `${approved} aprobados · faltan ${remaining} cr.`}
      </p>
    </div>
  );
}
