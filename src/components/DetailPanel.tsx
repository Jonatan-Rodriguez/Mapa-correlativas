import { useEffect, useRef } from 'react';
import {
  canCursar,
  describePrereqs,
  directPrereqCodes,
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
import { STATE_CLASS, STATE_LABEL, STATUS_LABEL, STATUS_OPTIONS, selectionForCode } from './meta';
import type { Selection } from './meta';
import { useFocusScope } from './useFocusScope';
import { useMediaQuery } from './useMediaQuery';

export type SheetMode = 'compact' | 'expanded';

interface Props {
  career: Career;
  progress: Progress;
  choices: SlotChoices;
  selection: Selection;
  collapsibleMobile?: boolean;
  sheetMode?: SheetMode;
  onSheetModeChange?: (mode: SheetMode) => void;
  onHeightChange?: (heightPx: number) => void;
  onFitRoute?: () => void;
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
  const {
    career,
    progress,
    choices,
    selection,
    collapsibleMobile = false,
    sheetMode = 'compact',
    onSheetModeChange,
    onHeightChange,
    onFitRoute,
    onClose,
  } = props;

  const panelRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const handleDragRef = useRef<{ startY: number; dragged: boolean } | null>(null);

  const isDesktop = useMediaQuery('(min-width: 768px)');
  const isModalMobile = !isDesktop && !collapsibleMobile;
  const isCollapsible = !isDesktop && collapsibleMobile;

  useFocusScope(panelRef, { trap: isModalMobile });

  useEffect(() => {
    if (!isModalMobile) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isModalMobile]);

  // Informa la altura real de la hoja en mobile para ajustar el padding/área visible del mapa
  useEffect(() => {
    if (!isCollapsible || !onHeightChange) return;
    const el = panelRef.current;
    if (!el) return;
    const report = () => onHeightChange(Math.round(el.getBoundingClientRect().height));
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => {
      ro.disconnect();
      onHeightChange(0);
    };
  }, [isCollapsible, onHeightChange, selection, sheetMode]);

  useEffect(() => {
    if (isCollapsible) {
      titleRef.current?.focus({ preventScroll: true });
    } else {
      closeRef.current?.focus({ preventScroll: true });
    }
  }, [isCollapsible, selection]);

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

  // ── Hoja inferior colapsable en vista "Mapa de rutas" mobile (en línea y pantalla completa) ──
  if (isCollapsible) {
    const isExpanded = sheetMode === 'expanded';
    const detailView = detailSubject ? getSubjectView(detailSubject, progress) : null;
    const needsCount = detailSubject ? directPrereqCodes(detailSubject).length : 0;
    const unlocksCount = detailSubject ? directUnlocks(career, detailSubject.code).length : 0;

    return (
      <aside
        ref={panelRef}
        role="complementary"
        aria-label={`Detalle de ${title}`}
        className={`anim-panel scroll-thin fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border-t border-border bg-surface shadow-pop pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] ${
          isExpanded
            ? 'max-h-[55vh] overflow-y-auto overscroll-contain pb-[calc(1rem+env(safe-area-inset-bottom))]'
            : 'overflow-hidden pb-[calc(0.5rem+env(safe-area-inset-bottom))]'
        }`}
      >
        {/* Handle táctil: tocar o arrastrar alterna entre compacta (~88 px) y expandida (55 vh) */}
        <button
          type="button"
          aria-label={isExpanded ? 'Contraer hoja de detalle' : 'Expandir hoja de detalle'}
          aria-expanded={isExpanded}
          onPointerDown={(e) => {
            handleDragRef.current = { startY: e.clientY, dragged: false };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const drag = handleDragRef.current;
            if (!drag || !onSheetModeChange) return;
            const dy = e.clientY - drag.startY;
            if (Math.abs(dy) >= 22) {
              drag.dragged = true;
              drag.startY = e.clientY;
              onSheetModeChange(dy < 0 ? 'expanded' : 'compact');
            }
          }}
          onPointerUp={() => {
            if (handleDragRef.current && !handleDragRef.current.dragged) {
              handleDragRef.current = null;
              onSheetModeChange?.(isExpanded ? 'compact' : 'expanded');
              return;
            }
            handleDragRef.current = null;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSheetModeChange?.(isExpanded ? 'compact' : 'expanded');
            }
          }}
          className="flex w-full touch-none items-center justify-center py-2"
        >
          <span className="h-1 w-10 rounded-full bg-border-strong" aria-hidden="true" />
        </button>

        {!isExpanded ? (
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h2
                    ref={titleRef}
                    tabIndex={-1}
                    className="truncate rounded text-sm font-semibold leading-tight text-fg focus:outline-none focus-visible:outline-2"
                  >
                    {title}
                  </h2>
                  {detailView ? (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-none !shadow-none ${STATE_CLASS[detailView.state]}`}
                    >
                      <StateIcon state={detailView.state} className="h-3 w-3" />
                      {STATE_LABEL[detailView.state]}
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 rounded-md bg-accent-soft px-1.5 py-0.5 text-[11px] font-medium leading-none text-accent-soft-fg">
                      Sin elegir
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] tabular-nums text-muted">
                  {detailSubject
                    ? `Necesita ${needsCount} · Desbloquea ${unlocksCount}`
                    : `Optativa · ${slot?.options.length ?? 0} opciones`}
                </p>
              </div>

              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Cerrar detalle"
                className="inline-flex min-h-[44px] min-w-[44px] -mr-1.5 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-fg"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSheetModeChange?.('expanded')}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface-2/70 px-3 py-1.5 text-xs font-medium text-fg transition hover:bg-surface-2"
              >
                <span>Ver detalle</span>
              </button>
              <button
                type="button"
                onClick={onFitRoute}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-accent/40 bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent-soft-fg transition hover:bg-accent-soft/80"
              >
                <Icon name="branch" className="h-3.5 w-3.5" />
                <span>Ver ruta completa</span>
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-muted">
                  {slot
                    ? `Optativa · ${slot.credits} créditos · Cuatrimestre ${slot.cuatrimestre}`
                    : `Cód. ${(subject as Subject).code} · ${(subject as Subject).credits} créditos · Cuatrimestre ${(subject as Subject).cuatrimestre}`}
                </p>
                <h2
                  ref={titleRef}
                  tabIndex={-1}
                  className="mt-0.5 rounded text-base font-semibold leading-snug tracking-tight focus:outline-none focus-visible:outline-2"
                >
                  {title}
                </h2>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {onFitRoute && (
                  <button
                    type="button"
                    onClick={() => {
                      onSheetModeChange?.('compact');
                      onFitRoute();
                    }}
                    aria-label="Ver ruta completa"
                    title="Ver ruta completa"
                    className="btn-icon"
                  >
                    <Icon name="branch" className="h-4 w-4" />
                  </button>
                )}
                <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar detalle" className="btn-icon">
                  <Icon name="x" />
                </button>
              </div>
            </div>

            {slot && (
              <SlotOptionsSection
                career={career}
                progress={progress}
                slot={slot}
                chosen={chosen}
                onChooseOption={props.onChooseOption}
              />
            )}

            {slot && !chosen && (
              <p className="mt-4 rounded-xl bg-surface-2 p-3 text-sm text-muted">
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
          </div>
        )}
      </aside>
    );
  }

  // ── Modo estándar: bottom sheet modal en "Por años" / Lista mobile, y columna lateral de 380 px en escritorio ──
  return (
    <>
      {isModalMobile && (
        <div
          className="anim-fade fixed inset-0 z-40 bg-bg/60 backdrop-blur-[2px] md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        ref={panelRef}
        role={isModalMobile ? 'dialog' : 'complementary'}
        aria-modal={isModalMobile ? true : undefined}
        aria-label={`Detalle de ${title}`}
        className="anim-panel scroll-thin fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto overscroll-contain rounded-t-3xl border border-border bg-surface p-5 pb-[calc(2rem+env(safe-area-inset-bottom))] shadow-pop md:sticky md:inset-x-auto md:bottom-auto md:top-16 md:z-auto md:mr-4 md:max-h-[calc(100vh-5rem)] md:w-[23.75rem] md:shrink-0 md:self-start md:rounded-2xl md:p-5 lg:mr-6"
      >
        <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-border-strong md:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-muted">
              {slot
                ? `Optativa · ${slot.credits} créditos · Cuatrimestre ${slot.cuatrimestre}`
                : `Cód. ${(subject as Subject).code} · ${(subject as Subject).credits} créditos · Cuatrimestre ${(subject as Subject).cuatrimestre}`}
            </p>
            <h2
              ref={titleRef}
              tabIndex={-1}
              className="mt-1 rounded text-base font-semibold leading-snug tracking-tight focus:outline-none focus-visible:outline-2 md:text-lg"
            >
              {title}
            </h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar detalle" className="btn-icon">
            <Icon name="x" />
          </button>
        </div>

        {slot && (
          <SlotOptionsSection
            career={career}
            progress={progress}
            slot={slot}
            chosen={chosen}
            onChooseOption={props.onChooseOption}
          />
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

function SlotOptionsSection({
  career,
  progress,
  slot,
  chosen,
  onChooseOption,
}: {
  career: Career;
  progress: Progress;
  slot: Career['slots'][number];
  chosen: Subject | undefined;
  onChooseOption: (slotId: string, code: string | null) => void;
}) {
  return (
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
                onClick={() => onChooseOption(slot.id, option.code)}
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
          onClick={() => onChooseOption(slot.id, null)}
          className="mt-2 inline-flex min-h-[44px] items-center text-sm text-muted underline underline-offset-2 hover:text-fg md:min-h-0"
        >
          Quitar elección
        </button>
      )}
    </div>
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
