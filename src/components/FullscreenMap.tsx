import { useCallback, useEffect, useRef, useState } from 'react';
import type { Career, Progress, SlotChoices } from '../engine';
import CareerMap from './CareerMap';
import type { MapLayoutInfo } from './CareerMap';
import { ArrowLegend } from './Legend';
import { Icon } from './icons';
import { selectionKey } from './meta';
import type { Selection } from './meta';
import type { CardBox } from './routing';
import {
  MAX_SCALE,
  SEMANTIC_ZOOM_THRESHOLD,
  chainCardKeys,
  clampPan,
  clampScale,
  computeMinScale,
  computeRouteBounds,
  fitRectTransform,
  panCardIntoView,
  zoomAtPoint,
} from './viewport';
import type { Size, Transform } from './viewport';

interface Props {
  career: Career;
  progress: Progress;
  choices: SlotChoices;
  selection: Selection | null;
  bottomSheetHeight: number;
  fitRouteSignal: number;
  onSelect: (selection: Selection) => void;
  onClearSelection: () => void;
  onClose: () => void;
  onFitRoute?: () => void;
}

const TOP_BAR_HEIGHT = 56;
const DRAG_THRESHOLD_PX = 8;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function FullscreenMap({
  career,
  progress,
  choices,
  selection,
  bottomSheetHeight,
  fitRouteSignal,
  onSelect,
  onClearSelection,
  onClose,
}: Props) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);

  const [viewport, setViewport] = useState<Size>({ w: window.innerWidth, h: window.innerHeight - TOP_BAR_HEIGHT });
  const [content, setContent] = useState<Size>({ w: 940, h: 680 });
  const [cardsReady, setCardsReady] = useState(false);
  const cardsRef = useRef<Map<string, CardBox>>(new Map());

  const minScale = computeMinScale(content.w, viewport.w, 12);
  const [zoomPct, setZoomPct] = useState(100);
  const [recalcSignal, setRecalcSignal] = useState(0);
  const transformRef = useRef<Transform>({ tx: 12, ty: 12, scale: 1 });
  const animFrameRef = useRef<number>(0);
  const wheelTimerRef = useRef<number>(0);
  const initializedRef = useRef(false);
  const handledSignalRef = useRef(0);
  const pannedSelectionRef = useRef<string | null>(selection ? selectionKey(selection) : null);

  // Estado de gestos Pointer Events (sin re-renderizar tarjetas en cada cuadro)
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    downStart: { x: number; y: number };
    moved: boolean;
    prevCentroid: { x: number; y: number } | null;
    prevDist: number | null;
  }>({
    downStart: { x: 0, y: 0 },
    moved: false,
    prevCentroid: null,
    prevDist: null,
  });
  const suppressClickUntilRef = useRef(0);

  const cancelAnim = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = 0;
    }
  }, []);

  const applyTransform = useCallback((next: Transform) => {
    transformRef.current = next;
    const layer = layerRef.current;
    if (layer) {
      layer.style.transform = `translate3d(${next.tx}px, ${next.ty}px, 0) scale(${next.scale})`;
      layer.classList.toggle('semantic-zoom', next.scale < SEMANTIC_ZOOM_THRESHOLD);
    }
    const pct = Math.round(next.scale * 100);
    setZoomPct((prev) => (prev === pct ? prev : pct));
  }, []);

  const animateTo = useCallback(
    (target: Transform, durationMs = 240) => {
      cancelAnim();
      if (prefersReducedMotion() || durationMs <= 0) {
        applyTransform(target);
        setRecalcSignal((n) => n + 1);
        return;
      }
      const start = { ...transformRef.current };
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / durationMs);
        const ease = 1 - (1 - p) ** 3;
        applyTransform({
          tx: start.tx + (target.tx - start.tx) * ease,
          ty: start.ty + (target.ty - start.ty) * ease,
          scale: start.scale + (target.scale - start.scale) * ease,
        });
        if (p < 1) {
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          animFrameRef.current = 0;
          setRecalcSignal((n) => n + 1);
        }
      };
      animFrameRef.current = requestAnimationFrame(step);
    },
    [applyTransform, cancelAnim],
  );

  useEffect(
    () => () => {
      cancelAnim();
      window.clearTimeout(wheelTimerRef.current);
    },
    [cancelAnim],
  );

  // Bloquea el scroll de la página de fondo mientras el overlay esté abierto
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setViewport({ w: Math.round(r.width), h: Math.round(r.height) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('orientationchange', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  // Re-ajusta escala y paneo dentro de los límites al rotar el celular o cambiar el área visible
  useEffect(() => {
    if (!initializedRef.current || animFrameRef.current !== 0 || viewport.w <= 0 || content.w <= 0) return;
    const cur = transformRef.current;
    const nextScale = clampScale(cur.scale, minScale, MAX_SCALE);
    const clamped = clampPan(cur.tx, cur.ty, nextScale, content, viewport);
    if (clamped.tx !== cur.tx || clamped.ty !== cur.ty || nextScale !== cur.scale) {
      applyTransform({ tx: clamped.tx, ty: clamped.ty, scale: nextScale });
    }
    setRecalcSignal((n) => n + 1);
  }, [applyTransform, content, minScale, viewport]);

  const handleLayoutMeasured = useCallback((info: MapLayoutInfo) => {
    cardsRef.current = info.cards;
    setCardsReady(info.cards.size > 0);
    setContent((prev) =>
      prev.w === info.width && prev.h === info.height ? prev : { w: info.width, h: info.height },
    );
  }, []);

  const computeFitRouteTarget = useCallback(
    (sel: Selection): Transform | null => {
      const keys = chainCardKeys(career, choices, sel);
      const bounds = computeRouteBounds(keys, cardsRef.current);
      if (!bounds) return null;
      const sheetH = bottomSheetHeight > 0 ? bottomSheetHeight : 96;
      return fitRectTransform(bounds, {
        viewport,
        content,
        minScale,
        maxScale: MAX_SCALE,
        margin: 16,
        topInset: 38,
        bottomInset: sheetH,
      });
    },
    [bottomSheetHeight, career, choices, content, minScale, viewport],
  );

  const handleFitRoute = useCallback(() => {
    if (!selection) return;
    const target = computeFitRouteTarget(selection);
    if (target) animateTo(target, 280);
  }, [animateTo, computeFitRouteTarget, selection]);

  // Encuadre inicial al abrir pantalla completa (o directo a la ruta si se abrió desde "Ver ruta completa")
  useEffect(() => {
    if (!initializedRef.current && cardsReady && content.w > 0 && viewport.w > 0) {
      initializedRef.current = true;
      if (fitRouteSignal > handledSignalRef.current && selection) {
        handledSignalRef.current = fitRouteSignal;
        const routeTarget = computeFitRouteTarget(selection);
        if (routeTarget) {
          applyTransform(routeTarget);
          return;
        }
      }
      const initial = fitRectTransform(
        { l: 0, t: 0, r: content.w, b: content.h },
        {
          viewport,
          content,
          minScale: computeMinScale(content.w, viewport.w, 12),
          maxScale: MAX_SCALE,
          margin: 12,
          topInset: 8,
          bottomInset: bottomSheetHeight,
        },
      );
      applyTransform(initial);
    }
  }, [applyTransform, bottomSheetHeight, cardsReady, computeFitRouteTarget, content, fitRouteSignal, selection, viewport]);

  // Responde a "Ver ruta completa" desde la hoja inferior cuando el mapa en pantalla completa ya está abierto
  useEffect(() => {
    if (!initializedRef.current || !cardsReady) return;
    if (fitRouteSignal > handledSignalRef.current) {
      handledSignalRef.current = fitRouteSignal;
      if (selection) {
        const target = computeFitRouteTarget(selection);
        if (target) animateTo(target, 280);
      }
    }
  }, [animateTo, cardsReady, computeFitRouteTarget, fitRouteSignal, selection]);

  // Al tocar/seleccionar una tarjeta: solo paneo suave para dejarla visible sobre la hoja, SIN cambiar el zoom
  useEffect(() => {
    const key = selection ? selectionKey(selection) : null;
    if (key === pannedSelectionRef.current) return;
    pannedSelectionRef.current = key;
    if (!key || !initializedRef.current) return;

    const box = cardsRef.current.get(key);
    if (!box) return;
    const sheetH = bottomSheetHeight > 0 ? bottomSheetHeight : 96;
    const next = panCardIntoView(box, transformRef.current, content, viewport, {
      top: 40,
      bottom: sheetH,
      margin: 14,
    });
    if (next !== transformRef.current) {
      animateTo(next, 220);
    }
  }, [animateTo, bottomSheetHeight, content, selection, viewport]);

  const handleFitAll = () => {
    const next = fitRectTransform(
      { l: 0, t: 0, r: content.w, b: content.h },
      {
        viewport,
        content,
        minScale,
        maxScale: MAX_SCALE,
        margin: 12,
        topInset: 8,
        bottomInset: bottomSheetHeight,
      },
    );
    animateTo(next, 260);
  };

  const stepZoom = (factor: number) => {
    const focal = {
      x: viewport.w / 2,
      y: Math.max(80, (viewport.h - bottomSheetHeight) / 2),
    };
    const next = zoomAtPoint(
      transformRef.current,
      transformRef.current.scale * factor,
      focal,
      minScale,
      content,
      viewport,
      { bottom: bottomSheetHeight },
    );
    animateTo(next, 180);
  };

  // Re-sincroniza centroide y distancia de los punteros activos al cambiar su cantidad
  const syncGestureAnchors = () => {
    const pts = [...pointersRef.current.values()];
    if (pts.length === 0) {
      gestureRef.current.prevCentroid = null;
      gestureRef.current.prevDist = null;
    } else if (pts.length === 1) {
      gestureRef.current.prevCentroid = { ...pts[0] };
      gestureRef.current.prevDist = null;
    } else {
      const [a, b] = pts;
      gestureRef.current.prevCentroid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      gestureRef.current.prevDist = Math.max(8, Math.hypot(b.x - a.x, b.y - a.y));
    }
  };

  const localPoint = (clientX: number, clientY: number) => {
    const r = surfaceRef.current?.getBoundingClientRect();
    return {
      x: clientX - (r?.left ?? 0),
      y: clientY - (r?.top ?? 0),
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cancelAnim();
    const pt = localPoint(e.clientX, e.clientY);
    pointersRef.current.set(e.pointerId, pt);

    if (pointersRef.current.size === 1) {
      gestureRef.current.downStart = pt;
      gestureRef.current.moved = false;
    } else {
      gestureRef.current.moved = true;
      pointersRef.current.forEach((_, id) => {
        try {
          surfaceRef.current?.setPointerCapture(id);
        } catch {
          /* ignorar */
        }
      });
    }
    syncGestureAnchors();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const pt = localPoint(e.clientX, e.clientY);
    pointersRef.current.set(e.pointerId, pt);

    const g = gestureRef.current;
    if (!g.moved) {
      const distFromDown = Math.hypot(pt.x - g.downStart.x, pt.y - g.downStart.y);
      if (pointersRef.current.size < 2 && distFromDown < DRAG_THRESHOLD_PX) return;
      g.moved = true;
      try {
        surfaceRef.current?.setPointerCapture(e.pointerId);
      } catch {
        /* ignorar */
      }
      syncGestureAnchors();
      return;
    }

    const pts = [...pointersRef.current.values()];
    const cur = transformRef.current;

    if (pts.length === 1) {
      const prev = g.prevCentroid ?? pts[0];
      const dx = pts[0].x - prev.x;
      const dy = pts[0].y - prev.y;
      const clamped = clampPan(cur.tx + dx, cur.ty + dy, cur.scale, content, viewport, {
        bottom: bottomSheetHeight,
      });
      applyTransform({ tx: clamped.tx, ty: clamped.ty, scale: cur.scale });
      g.prevCentroid = { ...pts[0] };
    } else if (pts.length >= 2) {
      const [a, b] = pts;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const dist = Math.max(8, Math.hypot(b.x - a.x, b.y - a.y));
      const prevMid = g.prevCentroid ?? mid;
      const prevDist = g.prevDist ?? dist;

      const wx = (prevMid.x - cur.tx) / cur.scale;
      const wy = (prevMid.y - cur.ty) / cur.scale;
      const nextScale = clampScale(cur.scale * (dist / prevDist), minScale, MAX_SCALE);
      const rawTx = mid.x - wx * nextScale;
      const rawTy = mid.y - wy * nextScale;
      const clamped = clampPan(rawTx, rawTy, nextScale, content, viewport, {
        bottom: bottomSheetHeight,
      });

      applyTransform({ tx: clamped.tx, ty: clamped.ty, scale: nextScale });
      g.prevCentroid = mid;
      g.prevDist = dist;
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) {
      if (gestureRef.current.moved) {
        suppressClickUntilRef.current = performance.now() + 140;
        setRecalcSignal((n) => n + 1);
      }
      gestureRef.current.moved = false;
    }
    syncGestureAnchors();
  };

  return (
    <div
      role="dialog"
      aria-label="Mapa de correlativas en pantalla completa"
      className="fixed inset-0 z-40 flex flex-col bg-bg"
    >
      {/* Barra superior mínima con safe-area insets */}
      <div
        style={{ minHeight: `${TOP_BAR_HEIGHT}px` }}
        className="relative z-20 flex flex-wrap items-center justify-between gap-1.5 border-b border-border bg-surface px-2 py-1.5 pt-[max(0.375rem,env(safe-area-inset-top))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]"
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar pantalla completa"
            className="btn-icon"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>

          <div className="flex items-center rounded-lg border border-border bg-surface-2 p-0.5">
            <button
              type="button"
              onClick={() => stepZoom(1 / 1.25)}
              disabled={zoomPct <= Math.round(minScale * 100)}
              aria-label="Alejar mapa"
              className="inline-flex min-h-[44px] min-w-[40px] items-center justify-center rounded-md text-fg transition hover:bg-surface disabled:opacity-40"
            >
              <Icon name="minus" className="h-4 w-4" />
            </button>
            <span
              aria-live="polite"
              className="min-w-[3rem] text-center text-xs font-semibold tabular-nums text-fg"
            >
              {zoomPct}%
            </span>
            <button
              type="button"
              onClick={() => stepZoom(1.25)}
              disabled={zoomPct >= Math.round(MAX_SCALE * 100)}
              aria-label="Acercar mapa"
              className="inline-flex min-h-[44px] min-w-[40px] items-center justify-center rounded-md text-fg transition hover:bg-surface disabled:opacity-40"
            >
              <Icon name="plus" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleFitAll}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-fg shadow-card transition hover:bg-surface-2"
          >
            Ver todo
          </button>
          <button
            type="button"
            disabled={!selection}
            onClick={handleFitRoute}
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-fg shadow-card transition hover:bg-surface-2 disabled:opacity-40"
          >
            <Icon name="branch" className="h-3.5 w-3.5" />
            <span>Ajustar a la ruta</span>
          </button>
        </div>
      </div>

      {/* Superficie interactiva: touch-action: none y sin selección de texto */}
      <div
        ref={surfaceRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onWheel={(e) => {
          e.preventDefault();
          const pt = localPoint(e.clientX, e.clientY);
          const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
          const next = zoomAtPoint(
            transformRef.current,
            transformRef.current.scale * factor,
            pt,
            minScale,
            content,
            viewport,
            { bottom: bottomSheetHeight },
          );
          applyTransform(next);
          window.clearTimeout(wheelTimerRef.current);
          wheelTimerRef.current = window.setTimeout(() => setRecalcSignal((n) => n + 1), 120);
        }}
        onClickCapture={(e) => {
          if (performance.now() < suppressClickUntilRef.current) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        onClick={(e) => {
          if (!selection) return;
          const target = e.target as HTMLElement;
          if (!target.closest('button, a, summary, details')) {
            onClearSelection();
          }
        }}
        className="relative flex-1 touch-none select-none overflow-hidden"
      >
        {selection !== null && (
          <div className="pointer-events-none absolute left-2.5 top-2.5 z-30 rounded-full border border-border bg-surface/95 px-2.5 py-1 shadow-card">
            <ArrowLegend />
          </div>
        )}

        <div ref={layerRef} style={{ transformOrigin: '0 0' }} className="will-change-transform">
          <CareerMap
            career={career}
            progress={progress}
            choices={choices}
            selection={selection}
            mobileMapMode="mapa"
            canvasMode
            recalcSignal={recalcSignal}
            onLayoutMeasured={handleLayoutMeasured}
            onSelect={onSelect}
            onClearSelection={onClearSelection}
          />
        </div>
      </div>
    </div>
  );
}
