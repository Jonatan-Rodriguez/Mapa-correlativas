export default function Footer({ careerId, planName }: { careerId: string; planName: string }) {
  const planText =
    careerId === 'tuds'
      ? 'plan de estudios 32.3 (R.C.S. 13/2022)'
      : `plan de estudios (${planName})`;

  return (
    <footer className="mt-auto border-t border-border/80 bg-surface/60 px-4 py-4 text-xs leading-relaxed text-muted sm:px-6">
      <div className="space-y-1">
        <p>
          Herramienta no oficial. Datos transcriptos del {planText} y del sistema de gestión de alumnos de la UNTREF.
          Verificá siempre en el sistema oficial antes de inscribirte.
        </p>
        <p>
          Tu progreso se guarda solo en este navegador y no se envía a ningún servidor. Exportalo de vez en cuando para
          tener un respaldo.
        </p>
      </div>
    </footer>
  );
}
