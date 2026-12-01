import { useEffect, useRef } from 'react';
import {
  canCursar,
  describePrereqs,
  directUnlocks,
  findSubject,
  getStatus,
  getSubjectView,
  getVisualState,
  isRegularized,
  statusRank,
  transitiveUnlocks,
} from '../engine';
import type { Career, Progress, SlotChoices, Status, Subject } from '../engine';
import { Icon, StateIcon } from './icons';
import { STATE_LABEL, STATUS_LABEL, STATUS_OPTIONS, selectionForCode } from './meta';
import type { Selection } from './meta';
import { useFocusScope } from './useFocusScope';
import { useMediaQuery } from './useMediaQuery';

interface Props {
  career: Career;
  progress: Progress;
  choices: SlotChoices;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onClose: () => void;
  onSetStatus: (code: string, status: Status) => void;
  onChooseOption: (slotId: string, code: string | null) => void;
}

function prereqSummary(career: Career, subject: Subject): string {
  if (subject.prereqs.length === 0) return 'Sin correlativas';
  return subject.prereqs
    .map((option) => option.map((code) => findSubject(career, code)?.name ?? `Cód. ${code}`).join(' + '))
    .join('  ó  ');
}

const sectionTitle = 'text-xs font-semibold uppercase tracking-[0.12em] text-muted';

export default function DetailPanel(props: Props) {
  const { career, progress, choices, selection, onClose } = props;
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const isDesktop = useMediaQuery('(min-width: 768px)');

  // En celular es un bottom sheet modal (foco atrapado, sin scroll de fondo); en desktop es una columna lateral fija de 380 px.
  useFocusScope(panelRef, { trap: !isDesktop });

  useEffect(() => {
    if (isDesktop) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isDesktop]);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, [selection]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const slot = selection.kind === 'slot' ? career.slots.find((s) => s.id === selection.id) : undefined;
  const subject = selection.kind === 'subject' ? findSubject(career, selection.code) : undefined;
  if (!slot && !subject) return null;

  const chosen = slot ? slot.options.find((o) => o.code === choices[slot.id]) : undefined;
  const title = slot ? slot.name : (subject as Subject).name;
  const detailSubject = chosen ?? subject;

  return (
    <>
      <div
        className="anim-fade fixed inset-0 z-40 bg-bg/60 backdrop-blur-[2px] md:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={panelRef}
        role={isDesktop ? 'complementary' : 'dialog'}
        aria-modal={isDesktop ? undefined : true}
        aria-label={`Detalle de ${title}`}
        className="anim-panel scroll-thin fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto overscroll-contain rounded-t-3xl border border-border bg-surface p-5 pb-8 shadow-pop md:sticky md:inset-x-auto md:bottom-auto md:top-4 md:z-auto md:mr-4 md:max-h-[calc(100vh-2rem)] md:w-[23.75rem] md:shrink-0 md:self-start md:rounded-2xl md:p-5 lg:mr-6"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border-strong md:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-muted">
              {slot
                ? `Optativa · ${slot.credits} créditos · Cuatrimestre ${slot.cuatrimestre}`
                : `Cód. ${(subject as Subject).code} · ${(subject as Subject).credits} créditos · Cuatrimestre ${(subject as Subject).cuatrimestre}`}
            </p>
            <h2 className="mt-1 text-lg font-semibold leading-snug tracking-tight">{title}</h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar detalle" className="btn-icon">
            <Icon name="x" />
          </button>
        </div>

        {slot && (
          <div className="mt-5">
            <h3 className={sectionTitle} id="opciones-optativa">
              Elegí una opción
            </h3>
            <ul className="mt-3 space-y-2" role="radiogroup" aria-labelledby="opciones-optativa">
              {slot.options.map((option) => {
                const state = getVisualState(option, progress);
                const isChosen = chosen?.code === option.code;
                return (
                  <li key={option.code}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isChosen}
                      onClick={() => props.onChooseOption(slot.id, option.code)}
                      className={`min-h-[44px] w-full rounded-xl border p-3 text-left text-sm transition duration-150 ${
                        isChosen
                          ? 'border-accent bg-accent-soft text-accent-soft-fg'
                          : 'border-border bg-surface hover:border-border-strong hover:bg-surface-2'
                      }`}
                    >
                      <span className="flex items-start justify-between gap-2 font-medium">
                        <span>{option.name}</span>
                        <span className="shrink-0 text-xs font-normal tabular-nums text-muted">Cód. {option.code}</span>
                      </span>
                      <span className="mt-1 block text-xs text-muted">{prereqSummary(career, option)}</span>
                      <span className="mt-2 flex items-center gap-1.5 text-xs font-medium">
                        <StateIcon state={state} className="h-3.5 w-3.5" /> {STATE_LABEL[state]}
                        {isChosen && <span className="ml-auto font-semibold">Elegida</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {chosen && (
              <button
                type="button"
                onClick={() => props.onChooseOption(slot.id, null)}
                className="mt-2 inline-flex min-h-[44px] items-center text-sm text-muted underline underline-offset-2 hover:text-fg md:min-h-0"
              >
                Quitar elección
              </button>
            )}
          </div>
        )}

        {slot && !chosen && (
          <p className="mt-5 rounded-xl bg-surface-2 p-3 text-sm text-muted">
            Elegí una opción para marcar su estado y ver qué necesitás para cursarla.
          </p>
        )}

        {detailSubject && (
          <SubjectDetail
            key={detailSubject.code}
            {...props}
            subject={detailSubject}
            heading={slot ? `Opción elegida: ${detailSubject.name}` : null}
          />
        )}
      </aside>
    </>
  );
}

function StatusStepper({
  subjectCode,
  status,
  onChange,
}: {
  subjectCode: string;
  status: Status;
  onChange: (status: Status) => void;
}) {
  const currentRank = statusRank(status);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className={sectionTitle} id={`estado-${subjectCode}`}>
          Estado
        </h3>
        <span className="text-xs font-medium text-muted">
          Paso {currentRank + 1} de {STATUS_OPTIONS.length}:{' '}
          <strong className="font-semibold text-fg">{STATUS_LABEL[status]}</strong>
        </span>
      </div>

      {/* Stepper interactivo: Pendiente → Cursando → Regular → Aprobada */}
      <div
        role="radiogroup"
        aria-labelledby={`estado-${subjectCode}`}
        className="relative mt-3 grid grid-cols-4 gap-1.5"
      >
        {STATUS_OPTIONS.map((option, idx) => {
          const rank = statusRank(option);
          const isCurrent = status === option;
          const isReached = rank < currentRank;

          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={isCurrent}
              onClick={() => onChange(option)}
              className={`group relative flex min-h-[56px] flex-col items-center justify-center rounded-xl border px-1.5 py-2.5 text-center transition duration-150 ${
                isCurrent
                  ? 'border-accent bg-accent-soft text-accent-soft-fg shadow-card ring-1 ring-accent'
                  : isReached
                    ? 'border-border-strong bg-surface-2 text-fg hover:border-accent/60'
                    : 'border-border bg-surface text-muted hover:border-border-strong hover:bg-surface-2 hover:text-fg'
              }`}
            >
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-xs font-semibold transition ${
                  isCurrent
                    ? 'bg-accent text-accent-fg'
                    : isReached
                      ? 'border border-st-aprobada-border bg-st-aprobada-bg text-st-aprobada-fg'
                      : 'border border-border-strong bg-surface text-muted'
                }`}
                aria-hidden="true"
              >
                {isReached ? <Icon name="check" className="h-3.5 w-3.5" /> : idx + 1}
              </span>
              <span className={`mt-1.5 text-xs leading-tight ${isCurrent ? 'font-semibold' : 'font-medium'}`}>
                {STATUS_LABEL[option]}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-2 flex items-center justify-between px-1 text-[11px] text-muted" aria-hidden="true">
        <span>Pendiente</span>
        <span>→</span>
        <span>Cursando</span>
        <span>→</span>
        <span>Regular</span>
        <span>→</span>
        <span>Aprobada</span>
      </p>
    </div>
  );
}

function SubjectDetail({
  career,
  progress,
  subject,
  heading,
  onSelect,
  onSetStatus,
}: Props & { subject: Subject; heading: string | null }) {
  const status = getStatus(progress, subject.code);
  const view = getSubjectView(subject, progress);
  const prereqs = describePrereqs(subject, progress);
  const direct = directUnlocks(career, subject.code);
  const directCodes = new Set(direct.map((d) => d.subject.code));
  const allChain = transitiveUnlocks(career, subject.code);
  const hasIndirect = allChain.length > direct.length;
  const regularized = isRegularized(status);

  const PrereqGroups = ({ mode }: { mode: 'cursar' | 'rendir' }) => (
    <div className="mt-2.5 space-y-2">
      {prereqs.map((option, i) => (
        <div key={i}>
          {i > 0 && <p className="my-1.5 text-center text-xs font-semibold text-muted">— ó —</p>}
          <ul className="space-y-0.5 rounded-xl border border-border p-1.5">
            {option.items.map((item) => (
              <PrereqRow
                key={item.code}
                career={career}
                code={item.code}
                status={item.status}
                ok={mode === 'cursar' ? item.okToCursar : item.okToRendir}
                requirement={mode === 'cursar' ? 'regular o aprobada' : 'aprobada'}
                onSelect={onSelect}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <div className="mt-5 space-y-6 border-t border-border pt-5">
      {heading && <h3 className="text-sm font-semibold">{heading}</h3>}

      <div>
        <StatusStepper
          subjectCode={subject.code}
          status={status}
          onChange={(next) => onSetStatus(subject.code, next)}
        />

        {view.inconsistent && (
          <p
            role="alert"
            className="mt-3 flex gap-2 rounded-xl border border-danger-border bg-danger-bg p-3 text-sm text-danger-fg"
          >
            <Icon name="alert" className="mt-0.5 h-4 w-4" />
            <span>
              <strong>Inconsistente con las correlativas.</strong> Marcaste esta materia como{' '}
              {STATUS_LABEL[status].toLowerCase()} sin cumplir lo que se pide. Se permite igual, pero conviene revisarlo.
            </span>
          </p>
        )}
      </div>

      <div>
        <h3 className={sectionTitle}>Para cursar necesitás</h3>
        {prereqs.length === 0 ? (
          <p className="mt-2.5 text-sm text-muted">Sin correlativas: podés anotarte directo.</p>
        ) : (
          <>
            <PrereqGroups mode="cursar" />
            <p className="mt-2 text-xs text-muted">
              {canCursar(subject, progress)
                ? 'Cumplís las correlativas para cursarla.'
                : 'Todavía faltan correlativas regularizadas para cursarla.'}
            </p>
          </>
        )}
      </div>

      <div>
        <h3 className={sectionTitle}>Para rendir el final</h3>
        {!regularized ? (
          <div className="mt-2.5 space-y-2">
            <p className="flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg">
              <Icon name="clock" className="h-4 w-4 text-muted" />
              <span>Primero tenés que regularizarla.</span>
            </p>
            {prereqs.length > 0 && (
              <>
                <p className="text-xs text-muted">Además, para el final necesitás tener aprobadas:</p>
                <PrereqGroups mode="rendir" />
              </>
            )}
          </div>
        ) : status === 'aprobada' ? (
          <div className="mt-2.5 space-y-2">
            <p className="flex items-center gap-2 text-sm text-st-aprobada-fg">
              <Icon name="check" className="h-4 w-4" />
              <span>Ya aprobaste esta materia.</span>
            </p>
            {prereqs.length > 0 && <PrereqGroups mode="rendir" />}
          </div>
        ) : (
          <div className="mt-2.5 space-y-2">
            <p className="flex items-center gap-2 text-sm text-st-aprobada-fg">
              <Icon name="check" className="h-4 w-4" />
              <span>
                {prereqs.length === 0
                  ? 'Cursada regularizada y sin correlativas: ya podés rendir el final.'
                  : 'Cursada regularizada.'}
              </span>
            </p>
            {prereqs.length > 0 && (
              <>
                <PrereqGroups mode="rendir" />
                <p className="text-xs text-muted">
                  {view.canRendir
                    ? 'Tenés todas las correlativas aprobadas: ya podés rendir el final.'
                    : 'Te falta aprobar las correlativas marcadas arriba.'}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      <div>
        <h3 className={sectionTitle}>Desbloquea</h3>
        {direct.length === 0 ? (
          <p className="mt-2.5 text-sm text-muted">No es correlativa de ninguna otra materia.</p>
        ) : (
          <ul className="mt-2.5 space-y-0.5 rounded-xl border border-border p-1.5">
            {direct.map((d) => (
              <li key={d.subject.code}>
                <button
                  type="button"
                  onClick={() => onSelect(selectionForCode(career, d.subject.code))}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-surface-2 md:min-h-0 md:py-1.5"
                >
                  <span className="font-medium">{d.subject.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted">
                    Cód. {d.subject.code}
                    {d.slotId ? ' · opt.' : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {hasIndirect && (
          <details className="group mt-3 rounded-xl border border-border bg-surface-2/60">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-medium text-fg select-none hover:bg-surface-2 md:min-h-0">
              <span>Cadena completa ({allChain.length} materias en total)</span>
              <Icon
                name="chevron"
                className="h-4 w-4 text-muted transition-transform duration-150 group-open:rotate-90"
              />
            </summary>
            <ul className="space-y-0.5 border-t border-border p-1.5">
              {allChain.map((d) => {
                const isDirect = directCodes.has(d.subject.code);
                return (
                  <li key={d.subject.code}>
                    <button
                      type="button"
                      onClick={() => onSelect(selectionForCode(career, d.subject.code))}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-surface md:min-h-0 md:py-1.5"
                    >
                      <span className="text-fg">
                        {d.subject.name}{' '}
                        <span className="text-muted">
                          · Cuat. {d.subject.cuatrimestre}
                          {d.slotId ? ' · optativa' : ''}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums text-muted">
                        Cód. {d.subject.code} {isDirect ? '(directa)' : '(indirecta)'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}

function PrereqRow({
  career,
  code,
  status,
  ok,
  requirement,
  onSelect,
}: {
  career: Career;
  code: string;
  status: Status;
  ok: boolean;
  requirement: string;
  onSelect: (selection: Selection) => void;
}) {
  const name = findSubject(career, code)?.name ?? `Cód. ${code}`;
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(selectionForCode(career, code))}
        className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-surface-2 md:min-h-0 md:items-start md:py-1.5"
      >
        <span className={`shrink-0 md:mt-0.5 ${ok ? 'text-st-aprobada-fg' : 'text-danger'}`}>
          <Icon name={ok ? 'check' : 'x'} className="h-4 w-4" />
        </span>
        <span>
          <span className="font-medium">{name}</span> <span className="text-xs tabular-nums text-muted">Cód. {code}</span>
          <span className="block text-xs text-muted">
            Estado: {STATUS_LABEL[status]} · pide {requirement} · {ok ? 'cumplido' : 'falta'}
          </span>
        </span>
      </button>
    </li>
  );
}
