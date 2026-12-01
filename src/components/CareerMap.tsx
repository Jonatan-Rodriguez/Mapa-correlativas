import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  approvedCredits,
  creditsPercent,
  creditsSummary,
  dependencyEdges,
  findSubject,
  getSubjectView,
  relatedCodes,
  totalCredits,
} from '../engine';
import type { Career, Edge, Progress, SlotChoices } from '../engine';
import GoalCard from './GoalCard';
import SlotCard from './SlotCard';
import SubjectCard from './SubjectCard';
import { Icon } from './icons';
import { selectionForCode, selectionKey, yearOf } from './meta';
import type { Selection } from './meta';
import { routeConnections } from './routing';
import type { CardBox, ColBox, ConnectionSpec } from './routing';
import { useMediaQuery } from './useMediaQuery';

interface Props {
  career: Career;
  progress: Progress;
  choices: SlotChoices;
  selection: Selection | null;
  showAllEdges?: boolean;
  onSelect: (selection: Selection) => void;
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

const COL_MIN_PX = 194;
const COL_MAX_PX = 262;
const INTRA_YEAR_GAP_PX = 16;
const BAND_H_PAD_PX = 30; // p-3.5 (28px) + borde (2px)
const INTER_YEAR_GAP_PX = 24;

export default function CareerMap({
  career,
  progress,
  choices,
  selection,
  showAllEdges = false,
  onSelect,
}: Props) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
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

  // Estado del acordeón mobile (< 768 px): abre por defecto el primer año con materias pendientes
  const [openYears, setOpenYears] = useState<Set<number>>(() => {
    const firstIncomplete = years.find((y) => {
      const s = creditsSummary(career, progress, choices, (c) => yearOf(c) === y);
      return s.approved < s.total;
    });
    return new Set([firstIncomplete ?? years[0] ?? 1]);
  });

  // Si en mobile se navega a una materia de otro año desde el panel, abre ese año automáticamente
  useEffect(() => {
    if (isDesktop || !selection) return;
    const targetYear = yearOfSelection(career, selection);
    if (targetYear !== null) {
      setOpenYears((prev) => (prev.has(targetYear) ? prev : new Set([...prev, targetYear])));
    }
  }, [career, isDesktop, selection]);

  const toggleYear = useCallback((year: number) => {
    setOpenYears((prev) => {
      const next = new Set(prev);
      if (next.has(year)) next.delete(year);
      else next.add(year);
      return next;
    });
  }, []);

  const focus = isDesktop ? (hover ?? selection) : null;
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
    if (!isDesktop) return [];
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
    } else if (showAllEdges) {
      for (const edge of edges) addEdge(edge, 'all', false);
    }

    return [...metaById.values()];
  }, [edges, highlight, isDesktop, keyOf, showAllEdges]);

  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap || !isDesktop) return;
    const wr = wrap.getBoundingClientRect();

    if (activeSpecs.length === 0) {
      setPaths((prev) => (prev.length === 0 ? prev : []));
      setSize((prev) => {
        const w = Math.round(wr.width);
        const h = Math.round(wr.height);
        return prev.w === w && prev.h === h ? prev : { w, h };
      });
      return;
    }

    const cards = new Map<string, CardBox>();
    wrap.querySelectorAll<HTMLElement>('[data-card]').forEach((el) => {
      const r = el.getBoundingClientRect();
      const col = Number(el.dataset.col ?? '1');
      cards.set(el.dataset.card as string, {
        l: r.left - wr.left,
        t: r.top - wr.top,
        r: r.right - wr.left,
        b: r.bottom - wr.top,
        col,
      });
    });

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
        l: cr.left - wr.left,
        r: cr.right - wr.left,
        headerBottom: hr.bottom - wr.top,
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
      const w = Math.round(wr.width);
      const h = Math.max(Math.round(wr.height), Math.ceil(maxBottom + 10));
      return prev.w === w && prev.h === h ? prev : { w, h };
    });
  }, [activeSpecs, isDesktop]);

  useLayoutEffect(() => {
    if (!isDesktop) return;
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
  }, [choices, isDesktop, measure, progress]);

  useEffect(() => {
    if (!selection) return;
    const root = wrapRef.current ?? document;
    const el = root.querySelector<HTMLElement>(`[data-card="${selectionKey(selection)}"]`);
    el?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [openYears, selection]);

  const selectedKey = selection ? selectionKey(selection) : null;
  const planTotal = totalCredits(career);
  const planApproved = approvedCredits(career, progress, choices);
  const planPercent = creditsPercent(career, progress, choices);

  // ── Vista Mobile (< 768 px): años como acordeón, cuatrimestres apilados, sin flechas ──
  if (!isDesktop) {
    return (
      <div className="space-y-3 px-4 pb-6 pt-1" role="region" aria-label="Materias por año">
        {years.map((year, idx) => {
          const cols = yearCols[idx];
          const isLastYear = idx === years.length - 1;
          const isOpen = openYears.has(year);
          const yearSummary = creditsSummary(career, progress, choices, (c) => yearOf(c) === year);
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
                  <span className="flex w-full items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-base font-bold uppercase tracking-wider text-fg">
                      <Icon
                        name="chevron"
                        className={`h-4 w-4 text-muted transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}
                      />
                      <span>Año {year}</span>
                    </span>
                    <span className="text-xs tabular-nums text-muted">
                      <span className="font-semibold text-fg">{yearSummary.approved}</span> / {yearSummary.total} cr.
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

                  {isLastYear && (
                    <GoalCard
                      careerName={career.name}
                      approved={planApproved}
                      total={planTotal}
                      percent={planPercent}
                    />
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    );
  }

  // ── Vista Desktop (>= 768 px): columnas fluidas por año + flechas ortogonales SVG ──
  const dim = (key: string) => highlight !== null && !highlight.keys.has(key);
  const gridTemplateColumns = yearCols
    .map((cols) => {
      const n = cols.length;
      const minW = n * COL_MIN_PX + (n - 1) * INTRA_YEAR_GAP_PX + BAND_H_PAD_PX;
      return `minmax(${minW}px, ${n}fr)`;
    })
    .join(' ');
  const maxWrapWidth =
    cuatrimestres.length * COL_MAX_PX +
    yearCols.reduce((s, cols) => s + (cols.length - 1) * INTRA_YEAR_GAP_PX + BAND_H_PAD_PX, 0) +
    Math.max(0, years.length - 1) * INTER_YEAR_GAP_PX;

  return (
    <div
      className="scroll-thin snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 pb-5 pt-1 sm:px-6 xl:snap-none"
      tabIndex={0}
      role="region"
      aria-label="Mapa de materias por año y cuatrimestre"
    >
      <div
        ref={wrapRef}
        className="relative isolate grid items-stretch pb-6"
        style={{
          gridTemplateColumns,
          columnGap: `${INTER_YEAR_GAP_PX}px`,
          maxWidth: `${maxWrapWidth}px`,
        }}
      >
        {years.map((year, idx) => {
          const cols = yearCols[idx];
          const isLastYear = idx === years.length - 1;
          const yearSummary = creditsSummary(career, progress, choices, (c) => yearOf(c) === year);
          const yearPct =
            yearSummary.total === 0 ? 0 : Math.round((yearSummary.approved / yearSummary.total) * 100);

          return (
            <section
              key={year}
              aria-label={`Año ${year}`}
              className="flex flex-col rounded-2xl border border-year-border bg-year-bg p-3.5"
            >
              <div className="relative z-20 mb-3.5 border-b border-year-border pb-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                  <h2 className="text-base font-bold uppercase tracking-wider text-fg">Año {year}</h2>
                  <span className="text-xs tabular-nums text-muted">
                    <span className="font-semibold text-fg">{yearSummary.approved}</span> / {yearSummary.total} cr.
                    {cols.length > 1 ? ' aprobados' : ''}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`Créditos aprobados del Año ${year}`}
                  aria-valuemin={0}
                  aria-valuemax={yearSummary.total}
                  aria-valuenow={yearSummary.approved}
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-border"
                >
                  <div
                    className="h-full rounded-full bg-st-aprobada-border transition-[width] duration-500 ease-out"
                    style={{ width: `${yearPct}%` }}
                  />
                </div>
              </div>

              <div
                className="grid flex-1 gap-4"
                style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(${COL_MIN_PX}px, 1fr))` }}
              >
                {cols.map((c, cIdx) => {
                  const cuatCredits = creditsSummary(career, progress, choices, (q) => q === c).total;
                  const isLastColOfCareer = isLastYear && cIdx === cols.length - 1;
                  return (
                    <div key={c} data-col-box={c} className="flex snap-start scroll-ml-4 flex-col">
                      <h3
                        data-col-header={c}
                        className="relative z-20 mb-3 text-xs font-semibold tracking-tight text-fg"
                      >
                        Cuatrimestre {c}{' '}
                        <span className="font-normal tabular-nums text-muted">· {cuatCredits} cr.</span>
                      </h3>
                      <div className="flex flex-1 flex-col gap-3.5">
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
                                onSelect={() => onSelect({ kind: 'subject', code: subject.code })}
                                onHover={(on) => setHover(on ? { kind: 'subject', code: subject.code } : null)}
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
                                onSelect={() => onSelect({ kind: 'slot', id: slot.id })}
                                onHover={(on) => setHover(on ? { kind: 'slot', id: slot.id } : null)}
                              />
                            );
                          })}
                        {isLastColOfCareer && (
                          <GoalCard
                            careerName={career.name}
                            approved={planApproved}
                            total={planTotal}
                            percent={planPercent}
                          />
                        )}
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
}
