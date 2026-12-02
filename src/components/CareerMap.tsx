import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  countApprovedSubjects,
  creditsSummary,
  dependencyEdges,
  findSubject,
  getSubjectView,
  relatedCodes,
} from '../engine';
import type { Career, Edge, Progress, SlotChoices } from '../engine';
import type { MobileMapMode } from '../store/storage';
import SlotCard from './SlotCard';
import SubjectCard from './SubjectCard';
import { Icon } from './icons';
import { selectionForCode, selectionKey, yearOf } from './meta';
import type { Selection } from './meta';
import { routeConnections } from './routing';
import type { CardBox, ColBox, ConnectionSpec } from './routing';
import { useMediaQuery } from './useMediaQuery';

export interface MapLayoutInfo {
  width: number;
  height: number;
  cards: Map<string, CardBox>;
}

interface Props {
  career: Career;
  progress: Progress;
  choices: SlotChoices;
  selection: Selection | null;
  showAllEdges?: boolean;
  mobileMapMode?: MobileMapMode;
  bottomSheetHeight?: number;
  canvasMode?: boolean;
  onLayoutMeasured?: (info: MapLayoutInfo) => void;
  onSelect: (selection: Selection) => void;
  onClearSelection?: () => void;
}

type ArrowKind = 'in' | 'out' | 'all';

interface DrawPath {
  id: string;
  d: string;
  kind: ArrowKind;
  direct: boolean;
}

interface Highlight {
  focusSet: Set<string>;
  up: Set<string>;
  down: Set<string>;
  keys: Set<string>;
}

/** Códigos de materia que representa una selección (un slot sin elegir representa todas sus opciones). */
function focusCodes(career: Career, choices: SlotChoices, sel: Selection): string[] {
  if (sel.kind === 'subject') return [sel.code];
  const slot = career.slots.find((s) => s.id === sel.id);
  if (!slot) return [];
  const chosen = slot.options.find((o) => o.code === choices[slot.id]);
  return chosen ? [chosen.code] : slot.options.map((o) => o.code);
}

function yearOfSelection(career: Career, sel: Selection): number | null {
  if (sel.kind === 'subject') {
    const s = findSubject(career, sel.code);
    return s ? yearOf(s.cuatrimestre) : null;
  }
  const slot = career.slots.find((x) => x.id === sel.id);
  return slot ? yearOf(slot.cuatrimestre) : null;
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DESKTOP_LAYOUT = {
  colMin: 190,
  colMax: 258,
  intraGap: 28,
  bandPad: 30, // p-3.5 (28px) + borde (2px)
  interGap: 28,
};

const COMPACT_LAYOUT = {
  colMin: 152, // ~150 px de ancho en vista Mapa mobile
  colMax: 168,
  intraGap: 22,
  bandPad: 22, // p-2.5 (20px) + borde (2px)
  interGap: 20,
};

const CareerMap = memo(function CareerMap({
  career,
  progress,
  choices,
  selection,
  showAllEdges = false,
  mobileMapMode = 'anios',
  bottomSheetHeight = 0,
  canvasMode = false,
  onLayoutMeasured,
  onSelect,
  onClearSelection,
}: Props) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const showAccordion = !canvasMode && !isDesktop && mobileMapMode === 'anios';
  const compact = canvasMode || (!isDesktop && mobileMapMode === 'mapa');

  const scrollerRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<Selection | null>(null);
  const [paths, setPaths] = useState<DrawPath[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const maxCuat = Math.max(
    0,
    ...career.subjects.map((s) => s.cuatrimestre),
    ...career.slots.map((s) => s.cuatrimestre),
  );
  const cuatrimestres = useMemo(() => Array.from({ length: maxCuat }, (_, i) => i + 1), [maxCuat]);
  const years = useMemo(() => Array.from(new Set(cuatrimestres.map(yearOf))), [cuatrimestres]);
  const yearCols = useMemo(
    () => years.map((y) => cuatrimestres.filter((c) => yearOf(c) === y)),
    [cuatrimestres, years],
  );

  // Al abrir la app en modo acordeón mobile, expande automáticamente el primer año con materias no aprobadas
  const [openYears, setOpenYears] = useState<Set<number>>(() => {
    const firstIncomplete = years.find((y) => {
      const s = countApprovedSubjects(career, progress, choices, (c) => yearOf(c) === y);
      return s.approved < s.total;
    });
    return new Set([firstIncomplete ?? years[0] ?? 1]);
  });

  useEffect(() => {
    if (!showAccordion || !selection) return;
    const targetYear = yearOfSelection(career, selection);
    if (targetYear !== null) {
      setOpenYears((prev) => (prev.has(targetYear) ? prev : new Set([...prev, targetYear])));
    }
  }, [career, selection, showAccordion]);

  const toggleYear = useCallback((year: number) => {
    setOpenYears((prev) => {
      const next = new Set(prev);
      if (next.has(year)) next.delete(year);
      else next.add(year);
      return next;
    });
  }, []);

  // En mobile no hay hover: en modo Mapa mobile las flechas se activan solo por selección
  const focus = showAccordion ? null : isDesktop ? (hover ?? selection) : selection;
  const effectiveShowAll = isDesktop && showAllEdges;

  const edges = useMemo(() => dependencyEdges(career), [career]);
  const keyOf = useCallback((code: string) => selectionKey(selectionForCode(career, code)), [career]);

  const highlight: Highlight | null = useMemo(() => {
    if (!focus) return null;
    const codes = focusCodes(career, choices, focus);
    const focusSet = new Set(codes);
    const up = new Set(codes);
    const down = new Set(codes);
    for (const code of codes) {
      const { ancestors, descendants } = relatedCodes(career, code);
      ancestors.forEach((c) => up.add(c));
      descendants.forEach((c) => down.add(c));
    }
    const keys = new Set<string>([selectionKey(focus)]);
    for (const code of [...up, ...down]) keys.add(keyOf(code));
    return { focusSet, up, down, keys };
  }, [career, choices, focus, keyOf]);

  const activeSpecs = useMemo(() => {
    if (showAccordion) return [];
    const metaById = new Map<string, { spec: ConnectionSpec; kind: ArrowKind; direct: boolean }>();

    const addEdge = (edge: Edge, kind: ArrowKind, direct: boolean) => {
      const fromKey = keyOf(edge.from);
      const toKey = keyOf(edge.to);
      if (fromKey === toKey) return;
      const id = `${fromKey}>${toKey}`;
      const existing = metaById.get(id);
      if (existing) {
        existing.spec.pairs.push(edge);
        if (direct) existing.direct = true;
      } else {
        metaById.set(id, {
          spec: { id, fromKey, toKey, pairs: [edge] },
          kind,
          direct,
        });
      }
    };

    if (highlight) {
      for (const edge of edges) {
        if (highlight.up.has(edge.from) && highlight.up.has(edge.to)) {
          addEdge(edge, 'in', highlight.focusSet.has(edge.to));
        } else if (highlight.down.has(edge.from) && highlight.down.has(edge.to)) {
          addEdge(edge, 'out', highlight.focusSet.has(edge.from));
        }
      }
    } else if (effectiveShowAll) {
      for (const edge of edges) addEdge(edge, 'all', false);
    }

    return [...metaById.values()];
  }, [edges, effectiveShowAll, highlight, keyOf, showAccordion]);

  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap || showAccordion) return;
    const wr = wrap.getBoundingClientRect();
    const unscaledW = wrap.offsetWidth || Math.round(wr.width);
    const unscaledH = wrap.offsetHeight || Math.round(wr.height);
    const scaleX = unscaledW > 0 && wr.width > 0 ? wr.width / unscaledW : 1;
    const scaleY = unscaledH > 0 && wr.height > 0 ? wr.height / unscaledH : 1;

    const cards = new Map<string, CardBox>();
    wrap.querySelectorAll<HTMLElement>('[data-card]').forEach((el) => {
      const r = el.getBoundingClientRect();
      const col = Number(el.dataset.col ?? '1');
      cards.set(el.dataset.card as string, {
        l: (r.left - wr.left) / scaleX,
        t: (r.top - wr.top) / scaleY,
        r: (r.right - wr.left) / scaleX,
        b: (r.bottom - wr.top) / scaleY,
        col,
      });
    });

    onLayoutMeasured?.({ width: unscaledW, height: unscaledH, cards });

    if (activeSpecs.length === 0) {
      setPaths((prev) => (prev.length === 0 ? prev : []));
      setSize((prev) => (prev.w === unscaledW && prev.h === unscaledH ? prev : { w: unscaledW, h: unscaledH }));
      return;
    }

    const columns = new Map<number, ColBox>();
    wrap.querySelectorAll<HTMLElement>('[data-col-box]').forEach((colEl) => {
      const col = Number(colEl.dataset.colBox ?? '1');
      const cr = colEl.getBoundingClientRect();
      const headerEl = colEl.querySelector<HTMLElement>('[data-col-header]');
      const hr = headerEl ? headerEl.getBoundingClientRect() : cr;
      const colCards: { l: number; t: number; r: number; b: number }[] = [];
      colEl.querySelectorAll<HTMLElement>('[data-card]').forEach((cardEl) => {
        const b = cards.get(cardEl.dataset.card as string);
        if (b) colCards.push(b);
      });
      columns.set(col, {
        col,
        l: (cr.left - wr.left) / scaleX,
        r: (cr.right - wr.left) / scaleX,
        headerBottom: (hr.bottom - wr.top) / scaleY,
        cards: colCards,
      });
    });

    const metaMap = new Map(activeSpecs.map((m) => [m.spec.id, m]));
    const { paths: routed, maxBottom } = routeConnections(
      activeSpecs.map((m) => m.spec),
      cards,
      columns,
    );

    const next: DrawPath[] = routed.map((r) => {
      const m = metaMap.get(r.id)!;
      return { id: r.id, d: r.d, kind: m.kind, direct: m.direct };
    });

    setPaths((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    setSize((prev) => {
      const h = Math.max(unscaledH, Math.ceil(maxBottom + 10));
      return prev.w === unscaledW && prev.h === h ? prev : { w: unscaledW, h: h };
    });
  }, [activeSpecs, onLayoutMeasured, showAccordion]);

  useLayoutEffect(() => {
    if (showAccordion) return;
    const wrap = wrapRef.current;
    if (!wrap) return;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(wrap);
    wrap.querySelectorAll('[data-card]').forEach((el) => observer.observe(el));
    window.addEventListener('resize', schedule);
    void document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [choices, compact, measure, progress, showAccordion]);

  // Posiciona la tarjeta seleccionada a la vista sobre la hoja inferior actual sin cambiar el zoom
  useEffect(() => {
    if (!selection || canvasMode) return;
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';

    if (compact) {
      const id = requestAnimationFrame(() => {
        const el = wrapRef.current?.querySelector<HTMLElement>(`[data-card="${selectionKey(selection)}"]`);
        const scroller = scrollerRef.current;
        if (!el || !scroller) return;

        const rect = el.getBoundingClientRect();
        const scrollerRect = scroller.getBoundingClientRect();
        if (rect.left < scrollerRect.left + 8 || rect.right > scrollerRect.right - 8) {
          const targetLeft =
            scroller.scrollLeft + (rect.left + rect.width / 2) - (scrollerRect.left + scrollerRect.width / 2);
          scroller.scrollTo({ left: Math.max(0, targetLeft), behavior });
        }

        const sheetH = bottomSheetHeight > 0 ? bottomSheetHeight : 94;
        const safeTop = 96;
        const safeBottom = window.innerHeight - sheetH - 14;
        if (rect.bottom > safeBottom) {
          const delta = Math.min(rect.bottom - safeBottom + 14, Math.max(0, rect.top - safeTop));
          if (delta > 0) window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior });
        } else if (rect.top < safeTop) {
          window.scrollTo({ top: Math.max(0, window.scrollY + (rect.top - safeTop - 12)), behavior });
        }
      });
      return () => cancelAnimationFrame(id);
    }

    const root = wrapRef.current ?? document;
    const el = root.querySelector<HTMLElement>(`[data-card="${selectionKey(selection)}"]`);
    el?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior });
  }, [bottomSheetHeight, canvasMode, compact, openYears, selection]);

  const selectedKey = selection ? selectionKey(selection) : null;

  // ── Vista Mobile "Por años": años como acordeón, cuatrimestres apilados, sin flechas ──
  if (showAccordion) {
    return (
      <div className="space-y-3 px-4 pb-6 pt-1" role="region" aria-label="Materias por año">
        {years.map((year, idx) => {
          const cols = yearCols[idx];
          const isOpen = openYears.has(year);
          const yearSummary = creditsSummary(career, progress, choices, (c) => yearOf(c) === year);
          const yearSubjects = countApprovedSubjects(career, progress, choices, (c) => yearOf(c) === year);
          const yearPct =
            yearSummary.total === 0 ? 0 : Math.round((yearSummary.approved / yearSummary.total) * 100);
          const panelId = `year-panel-${year}`;

          return (
            <section
              key={year}
              aria-label={`Año ${year}`}
              className="overflow-hidden rounded-2xl border border-year-border bg-year-bg"
            >
              <h2>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleYear(year)}
                  className="flex min-h-[54px] w-full flex-col justify-center gap-2 px-4 py-3 text-left transition hover:bg-surface/40"
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-base font-bold uppercase tracking-wider text-fg">
                      <Icon
                        name="chevron"
                        className={`h-4 w-4 text-muted transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}
                      />
                      <span>Año {year}</span>
                    </span>
                    <span className="text-xs tabular-nums text-muted">
                      <span className="font-semibold text-fg">{yearSubjects.approved}</span> / {yearSubjects.total}{' '}
                      materias · <span className="font-semibold text-fg">{yearSummary.approved}</span> /{' '}
                      {yearSummary.total} cr.
                    </span>
                  </span>
                  <span className="block h-1.5 w-full overflow-hidden rounded-full bg-border" aria-hidden="true">
                    <span
                      className="block h-full rounded-full bg-st-aprobada-border transition-[width] duration-500 ease-out"
                      style={{ width: `${yearPct}%` }}
                    />
                  </span>
                </button>
              </h2>

              {isOpen && (
                <div id={panelId} className="space-y-5 border-t border-year-border px-3.5 pb-4 pt-3.5">
                  {cols.map((c) => {
                    const cuatCredits = creditsSummary(career, progress, choices, (q) => q === c).total;
                    return (
                      <div key={c}>
                        <h3 className="mb-2.5 text-xs font-semibold tracking-tight text-fg">
                          Cuatrimestre {c}{' '}
                          <span className="font-normal tabular-nums text-muted">· {cuatCredits} cr.</span>
                        </h3>
                        <div className="space-y-2.5">
                          {career.subjects
                            .filter((s) => s.cuatrimestre === c)
                            .map((subject) => {
                              const key = `s:${subject.code}`;
                              return (
                                <SubjectCard
                                  key={subject.code}
                                  cardKey={key}
                                  subject={subject}
                                  view={getSubjectView(subject, progress)}
                                  selected={selectedKey === key}
                                  dimmed={false}
                                  onSelect={() => onSelect({ kind: 'subject', code: subject.code })}
                                />
                              );
                            })}
                          {career.slots
                            .filter((s) => s.cuatrimestre === c)
                            .map((slot) => {
                              const key = `o:${slot.id}`;
                              const found = findSubject(career, choices[slot.id] ?? '');
                              const option =
                                found && slot.options.some((o) => o.code === found.code) ? found : undefined;
                              return (
                                <SlotCard
                                  key={slot.id}
                                  cardKey={key}
                                  slot={slot}
                                  chosenName={option?.name ?? null}
                                  chosenCode={option?.code ?? null}
                                  view={option ? getSubjectView(option, progress) : null}
                                  selected={selectedKey === key}
                                  dimmed={false}
                                  onSelect={() => onSelect({ kind: 'slot', id: slot.id })}
                                />
                              );
                            })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    );
  }

  // ── Grilla por años y cuatrimestres + flechas ortogonales SVG (escritorio y variante compacta en mobile) ──
  const layout = compact ? COMPACT_LAYOUT : DESKTOP_LAYOUT;
  const dim = (key: string) => highlight !== null && !highlight.keys.has(key);
  const gridTemplateColumns = yearCols
    .map((cols) => {
      const n = cols.length;
      const minW = n * layout.colMin + (n - 1) * layout.intraGap + layout.bandPad;
      return `minmax(${minW}px, ${n}fr)`;
    })
    .join(' ');
  const maxWrapWidth =
    cuatrimestres.length * layout.colMax +
    yearCols.reduce((s, cols) => s + (cols.length - 1) * layout.intraGap + layout.bandPad, 0) +
    Math.max(0, years.length - 1) * layout.interGap;

  return (
    <div
      ref={scrollerRef}
      onClick={(e) => {
        if (!selection || !onClearSelection) return;
        const target = e.target as HTMLElement;
        if (!target.closest('button, a, summary, details')) {
          onClearSelection();
        }
      }}
      className={
        canvasMode
          ? 'inline-block p-3'
          : compact
            ? 'scroll-thin overflow-x-auto overflow-y-hidden px-3 pb-4 pt-1'
            : 'scroll-thin snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 pb-5 pt-1 sm:px-6 xl:snap-none'
      }
      tabIndex={canvasMode ? undefined : 0}
      role="region"
      aria-label="Mapa de materias por año y cuatrimestre"
    >
      <div
        ref={wrapRef}
        className="relative isolate grid items-stretch pb-5"
        style={{
          gridTemplateColumns,
          columnGap: `${layout.interGap}px`,
          maxWidth: `${maxWrapWidth}px`,
        }}
      >
        {years.map((year, idx) => {
          const cols = yearCols[idx];
          const yearSummary = creditsSummary(career, progress, choices, (c) => yearOf(c) === year);
          const yearPct =
            yearSummary.total === 0 ? 0 : Math.round((yearSummary.approved / yearSummary.total) * 100);

          return (
            <section
              key={year}
              aria-label={`Año ${year}`}
              className={`flex flex-col rounded-2xl border border-year-border bg-year-bg ${compact ? 'p-2.5' : 'p-3.5'}`}
            >
              <div className={`relative z-20 border-b border-year-border ${compact ? 'mb-2.5 pb-2' : 'mb-3.5 pb-2.5'}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                  <h2
                    className={`font-bold uppercase tracking-wider text-fg ${compact ? 'text-sm' : 'text-base'}`}
                  >
                    Año {year}
                  </h2>
                  <span className="text-xs tabular-nums text-muted">
                    <span className="font-semibold text-fg">{yearSummary.approved}</span> / {yearSummary.total} cr.
                    {!compact && cols.length > 1 ? ' aprobados' : ''}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`Créditos aprobados del Año ${year}`}
                  aria-valuemin={0}
                  aria-valuemax={yearSummary.total}
                  aria-valuenow={yearSummary.approved}
                  className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border"
                >
                  <div
                    className="h-full rounded-full bg-st-aprobada-border transition-[width] duration-500 ease-out"
                    style={{ width: `${yearPct}%` }}
                  />
                </div>
              </div>

              <div
                className="grid items-start"
                style={{
                  gridTemplateColumns: `repeat(${cols.length}, minmax(${layout.colMin}px, 1fr))`,
                  columnGap: `${layout.intraGap}px`,
                }}
              >
                {cols.map((c) => {
                  const cuatCredits = creditsSummary(career, progress, choices, (q) => q === c).total;
                  return (
                    <div key={c} data-col-box={c} className={compact ? '' : 'snap-start scroll-ml-4'}>
                      <h3
                        data-col-header={c}
                        className={`relative z-20 text-xs font-semibold tracking-tight text-fg ${
                          compact ? 'mb-2' : 'mb-3'
                        }`}
                      >
                        {compact ? `Cuat. ${c}` : `Cuatrimestre ${c}`}{' '}
                        <span className="font-normal tabular-nums text-muted">· {cuatCredits} cr.</span>
                      </h3>
                      <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
                        {career.subjects
                          .filter((s) => s.cuatrimestre === c)
                          .map((subject) => {
                            const key = `s:${subject.code}`;
                            return (
                              <SubjectCard
                                key={subject.code}
                                cardKey={key}
                                subject={subject}
                                view={getSubjectView(subject, progress)}
                                selected={selectedKey === key}
                                dimmed={dim(key)}
                                compact={compact}
                                onSelect={() => onSelect({ kind: 'subject', code: subject.code })}
                                onHover={
                                  isDesktop ? (on) => setHover(on ? { kind: 'subject', code: subject.code } : null) : undefined
                                }
                              />
                            );
                          })}
                        {career.slots
                          .filter((s) => s.cuatrimestre === c)
                          .map((slot) => {
                            const key = `o:${slot.id}`;
                            const found = findSubject(career, choices[slot.id] ?? '');
                            const option = found && slot.options.some((o) => o.code === found.code) ? found : undefined;
                            return (
                              <SlotCard
                                key={slot.id}
                                cardKey={key}
                                slot={slot}
                                chosenName={option?.name ?? null}
                                chosenCode={option?.code ?? null}
                                view={option ? getSubjectView(option, progress) : null}
                                selected={selectedKey === key}
                                dimmed={dim(key)}
                                compact={compact}
                                onSelect={() => onSelect({ kind: 'slot', id: slot.id })}
                                onHover={
                                  isDesktop ? (on) => setHover(on ? { kind: 'slot', id: slot.id } : null) : undefined
                                }
                              />
                            );
                          })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        {/* Capa SVG z-10: por encima del fondo de banda de año, pero DETRÁS de encabezados y tarjetas opacas (z-20) */}
        <svg
          className="pointer-events-none absolute left-0 top-0 z-10 overflow-hidden"
          width={size.w}
          height={size.h}
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <marker id="arrow-all" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M0 1.2 L8.5 5 L0 8.8z" style={{ fill: 'rgb(var(--muted))' }} />
            </marker>
            <marker id="arrow-in" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
              <path d="M0 1.2 L8.5 5 L0 8.8z" style={{ fill: 'rgb(var(--arrow-in))' }} />
            </marker>
            <marker id="arrow-out" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
              <path d="M0 1.2 L8.5 5 L0 8.8z" style={{ fill: 'rgb(var(--arrow-out))' }} />
            </marker>
          </defs>
          {paths.map((p) => {
            const stroke =
              p.kind === 'in'
                ? 'rgb(var(--arrow-in))'
                : p.kind === 'out'
                  ? 'rgb(var(--arrow-out))'
                  : 'rgb(var(--muted))';
            const marker =
              p.kind === 'in' ? 'url(#arrow-in)' : p.kind === 'out' ? 'url(#arrow-out)' : 'url(#arrow-all)';
            const strokeWidth = p.kind === 'all' ? 1.2 : p.direct ? 2.2 : 1.75;
            const opacity = p.kind === 'all' ? 0.24 : p.direct ? 1 : 0.78;
            return (
              <path
                key={p.id}
                d={p.d}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                markerEnd={marker}
                style={{
                  stroke,
                  strokeWidth,
                  opacity,
                  transition: 'opacity 0.16s ease',
                }}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
});

export default CareerMap;
