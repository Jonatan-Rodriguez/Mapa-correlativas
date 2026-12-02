interface Props {
  approved: number;
  total: number;
  percent: number;
}

/**
 * Anillo de progreso de créditos: 48 px en mobile y 56 px en escritorio,
 * con porcentaje entero en el centro y transición desactivada en prefers-reduced-motion.
 */
export default function ProgressRing({ approved, total, percent }: Props) {
  const clamped = Math.max(0, Math.min(100, percent));
  const rounded = Math.round(clamped);

  const radius = 23;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      role="img"
      aria-label={`${approved} de ${total} créditos aprobados, ${percent.toLocaleString('es-AR')} %`}
      className="relative grid h-12 w-12 shrink-0 place-items-center md:h-14 md:w-14"
    >
      <svg viewBox="0 0 56 56" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke="rgb(var(--border))"
          strokeWidth="5"
        />
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke="rgb(var(--st-aprobada-border))"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute text-xs font-bold tabular-nums text-fg" aria-hidden="true">
        {rounded}%
      </span>
    </div>
  );
}
