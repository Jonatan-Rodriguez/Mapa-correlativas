import { describe, expect, it } from 'vitest';
import tudsData from '../data/careers/tuds.json';
import type { Career } from '../engine';
import {
  buildActiveConnections,
  computeChainHighlight,
  computeContentSize,
  pointsToRoundedPath,
  rectInContentSpace,
  routeConnections,
} from './routing';
import type { CardBox, ColBox, ConnectionSpec, ContentBoxMetrics, Rect } from './routing';
import { chainCardKeys, computeMinScale, computeRouteBounds, fitRectTransform } from './viewport';

/** Verifica que ningún segmento ortogonal (p -> q) atraviese el interior de una tarjeta. */
function intersectsRect(p: { x: number; y: number }, q: { x: number; y: number }, r: Rect): boolean {
  const eps = 0.5;
  if (Math.abs(p.x - q.x) < 0.2) {
    // Segmento vertical
    const x = p.x;
    const yMin = Math.min(p.y, q.y);
    const yMax = Math.max(p.y, q.y);
    return x > r.l + eps && x < r.r - eps && yMax > r.t + eps && yMin < r.b - eps;
  }
  if (Math.abs(p.y - q.y) < 0.2) {
    // Segmento horizontal
    const y = p.y;
    const xMin = Math.min(p.x, q.x);
    const xMax = Math.max(p.x, q.x);
    return y > r.t + eps && y < r.b - eps && xMax > r.l + eps && xMin < r.r - eps;
  }
  return false;
}

function buildGrid(heightsPerCol: number[][]) {
  const cards = new Map<string, CardBox>();
  const columns = new Map<number, ColBox>();
  let x = 20;
  heightsPerCol.forEach((heights, idx) => {
    const col = idx + 1;
    const l = x;
    const r = x + 210;
    const headerBottom = 64;
    let y = 80;
    const colCards: Rect[] = [];
    heights.forEach((h, row) => {
      const box: CardBox = { l, t: y, r, b: y + h, col };
      cards.set(`c${col}-${row + 1}`, box);
      colCards.push(box);
      y += h + 14; // gap de 14px entre tarjetas
    });
    columns.set(col, { col, l, r, headerBottom, cards: colCards });
    x = r + (col % 2 === 0 ? 52 : 18); // gutter intra-año (18px) e inter-año (52px)
  });
  return { cards, columns };
}

describe('routeConnections', () => {
  it('esquiva todas las tarjetas incluso saltando 1, 2 y 3 columnas con alturas desparejas', () => {
    const { cards, columns } = buildGrid([
      [96, 108, 92, 104],
      [112, 94, 106, 98],
      [90, 118, 96, 102],
      [104, 92, 114, 96],
      [98, 102],
    ]);

    const specs: ConnectionSpec[] = [
      { id: 'adj', fromKey: 'c1-1', toKey: 'c2-3', pairs: [{ from: '1', to: '2' }] },
      { id: 'skip1', fromKey: 'c1-4', toKey: 'c3-1', pairs: [{ from: '3', to: '4' }] },
      { id: 'skip2', fromKey: 'c2-1', toKey: 'c5-2', pairs: [{ from: '5', to: '6' }] },
      { id: 'skip3', fromKey: 'c1-2', toKey: 'c4-3', pairs: [{ from: '7', to: '8' }] },
    ];

    const { paths } = routeConnections(specs, cards, columns);
    expect(paths).toHaveLength(4);

    for (const path of paths) {
      expect(path.d).toMatch(/^M/);
      for (let i = 0; i < path.points.length - 1; i++) {
        const p = path.points[i];
        const q = path.points[i + 1];
        cards.forEach((rect, key) => {
          if (key === path.fromKey || key === path.toKey) return;
          expect(intersectsRect(p, q, rect)).toBe(false);
        });
      }
    }
  });

  it('asigna carriles X distintos a flechas paralelas que comparten el mismo gutter', () => {
    const { cards, columns } = buildGrid([
      [96, 96, 96],
      [96, 96, 96],
    ]);
    const specs: ConnectionSpec[] = [
      { id: 'e1', fromKey: 'c1-1', toKey: 'c2-3', pairs: [{ from: 'a', to: 'd' }] },
      { id: 'e2', fromKey: 'c1-2', toKey: 'c2-2', pairs: [{ from: 'b', to: 'e' }] },
      { id: 'e3', fromKey: 'c1-3', toKey: 'c2-1', pairs: [{ from: 'c', to: 'f' }] },
    ];

    const { paths } = routeConnections(specs, cards, columns);
    const xs = paths.map((p) => p.points[1].x);
    expect(new Set(xs.map((x) => Math.round(x * 10))).size).toBe(3);
  });

  it('pointsToRoundedPath simplifica tramos colineales y redondea esquinas', () => {
    const d = pointsToRoundedPath([
      { x: 0, y: 10 },
      { x: 20, y: 10 },
      { x: 40, y: 10 },
      { x: 40, y: 50 },
      { x: 80, y: 50 },
    ]);
    expect(d).toContain('Q40 10');
    expect(d).toContain('Q40 50');
  });

  it('computeContentSize usa el tamaño total del contenido (scrollWidth/scrollHeight) y nunca recorta al viewport', () => {
    // Simula mobile 390 px donde el viewport visible mide 366 px pero el mapa completo mide 910 x 680 px
    const size = computeContentSize(
      {
        rect: { left: 12, top: 104, width: 366, height: 520 },
        offsetWidth: 366,
        offsetHeight: 520,
        scrollWidth: 910,
        scrollHeight: 680,
      },
      705,
    );
    expect(size.width).toBe(910);
    expect(size.height).toBe(715); // max(680, ceil(705 + 10))
  });

  it('las coordenadas medidas y las rutas generadas son idénticas con cualquier scroll horizontal/vertical o zoom', () => {
    const career = tudsData as Career;
    const totalW = 910;
    const totalH = 720;

    // Ubica las tarjetas reales de TUDS en una grilla compacta mobile de 5 columnas (0..910 px)
    const trueCards = new Map<string, CardBox>();
    const trueCols = new Map<number, ColBox>();
    const colX = [11, 185, 379, 553, 747];
    const colW = 152;

    for (let c = 1; c <= 5; c++) {
      const l = colX[c - 1];
      const r = l + colW;
      let y = 76;
      const colCards: Rect[] = [];

      for (const s of career.subjects.filter((x) => x.cuatrimestre === c)) {
        const box: CardBox = { l, t: y, r, b: y + 116, col: c };
        trueCards.set(`s:${s.code}`, box);
        colCards.push(box);
        y += 126;
      }
      for (const slot of career.slots.filter((x) => x.cuatrimestre === c)) {
        const box: CardBox = { l, t: y, r, b: y + 116, col: c };
        trueCards.set(`o:${slot.id}`, box);
        colCards.push(box);
        y += 126;
      }
      trueCols.set(c, { col: c, l, r, headerBottom: 68, cards: colCards });
    }

    // Simula getBoundingClientRect() bajo distintas combinaciones de scroll y zoom CSS
    const measureAt = (opts: {
      scrollerScrollLeft: number;
      windowScrollY: number;
      scale: number;
      tx?: number;
      ty?: number;
      internalScrollLeft?: number;
      internalScrollTop?: number;
    }) => {
      const {
        scrollerScrollLeft,
        windowScrollY,
        scale,
        tx = 12,
        ty = 96,
        internalScrollLeft = 0,
        internalScrollTop = 0,
      } = opts;

      const wrapLeft = tx - scrollerScrollLeft;
      const wrapTop = ty - windowScrollY;
      const metrics: ContentBoxMetrics = {
        rect: {
          left: wrapLeft,
          top: wrapTop,
          width: totalW * scale,
          height: totalH * scale,
        },
        offsetWidth: totalW,
        offsetHeight: totalH,
        scrollWidth: totalW,
        scrollHeight: totalH,
        scrollLeft: internalScrollLeft,
        scrollTop: internalScrollTop,
      };

      const measuredCards = new Map<string, CardBox>();
      trueCards.forEach((box, key) => {
        const elViewportRect = {
          left: wrapLeft + (box.l - internalScrollLeft) * scale,
          top: wrapTop + (box.t - internalScrollTop) * scale,
          width: (box.r - box.l) * scale,
          height: (box.b - box.t) * scale,
        };
        measuredCards.set(key, { ...rectInContentSpace(elViewportRect, metrics), col: box.col });
      });

      const measuredCols = new Map<number, ColBox>();
      trueCols.forEach((col, c) => {
        const colViewportRect = {
          left: wrapLeft + (col.l - internalScrollLeft) * scale,
          top: wrapTop + (40 - internalScrollTop) * scale,
          width: (col.r - col.l) * scale,
          height: 600 * scale,
        };
        const headerViewportRect = {
          left: colViewportRect.left,
          top: colViewportRect.top,
          width: colViewportRect.width,
          height: (col.headerBottom - 40) * scale,
        };
        const cb = rectInContentSpace(colViewportRect, metrics);
        const hb = rectInContentSpace(headerViewportRect, metrics);
        measuredCols.set(c, {
          col: c,
          l: cb.l,
          r: cb.r,
          headerBottom: hb.b,
          cards: col.cards.map((_, idx) => {
            const matching = [...measuredCards.values()].filter((mc) => mc.col === c);
            return matching[idx];
          }),
        });
      });

      const sel = { kind: 'subject' as const, code: '1701' }; // Algoritmos I (col 1 -> cadena hasta col 5)
      const highlight = computeChainHighlight(career, {}, sel);
      const specs = buildActiveConnections(career, highlight, false).map((m) => m.spec);
      const routed = routeConnections(specs, measuredCards, measuredCols);
      const svgSize = computeContentSize(metrics, routed.maxBottom);

      return { highlight: highlight!, specs, routed, svgSize, measuredCards };
    };

    const atOrigin = measureAt({ scrollerScrollLeft: 0, windowScrollY: 0, scale: 1 });
    const scrolled = measureAt({ scrollerScrollLeft: 510, windowScrollY: 340, scale: 1 });
    const internalScrolled = measureAt({
      scrollerScrollLeft: 0,
      windowScrollY: 0,
      scale: 1,
      internalScrollLeft: 420,
      internalScrollTop: 190,
    });
    const zoomedOut = measureAt({ scrollerScrollLeft: 0, windowScrollY: 0, scale: 0.42, tx: 14, ty: 48 });
    const zoomedIn = measureAt({ scrollerScrollLeft: 0, windowScrollY: 0, scale: 1.55, tx: -380, ty: -160 });

    // 1. Invariancia exacta al scroll y al zoom
    expect(scrolled.routed.paths.map((p) => p.d)).toEqual(atOrigin.routed.paths.map((p) => p.d));
    expect(internalScrolled.routed.paths.map((p) => p.d)).toEqual(atOrigin.routed.paths.map((p) => p.d));
    expect(zoomedOut.routed.paths.map((p) => p.d)).toEqual(atOrigin.routed.paths.map((p) => p.d));
    expect(zoomedIn.routed.paths.map((p) => p.d)).toEqual(atOrigin.routed.paths.map((p) => p.d));

    // 2. Cobertura de TODAS las tarjetas de la cadena (incluyendo columnas 3, 4 y 5 fuera del viewport de 366 px)
    const expectedChainKeys = chainCardKeys(career, {}, { kind: 'subject', code: '1701' });
    expect(expectedChainKeys.has('s:1717')).toBe(true); // Base de Datos (cuat. 5, x ~ 747..899 px)
    expect(expectedChainKeys.has('s:1718')).toBe(true); // Ingeniería de Software I (cuat. 5)
    expect(expectedChainKeys.has('o:1740')).toBe(true); // Optativa (cuat. 4)

    const touchedKeys = new Set<string>(['s:1701']);
    for (const p of scrolled.routed.paths) {
      touchedKeys.add(p.fromKey);
      touchedKeys.add(p.toKey);
      // Ningún punto queda recortado fuera del SVG
      for (const pt of p.points) {
        expect(pt.x).toBeGreaterThanOrEqual(0);
        expect(pt.x).toBeLessThanOrEqual(scrolled.svgSize.width);
        expect(pt.y).toBeGreaterThanOrEqual(0);
        expect(pt.y).toBeLessThanOrEqual(scrolled.svgSize.height);
      }
    }
    expect(touchedKeys).toEqual(expectedChainKeys);
    expect(scrolled.svgSize.width).toBeGreaterThanOrEqual(910);

    // 3. "Ajustar a la ruta" sigue encuadrando toda la cadena de punta a punta (col 1 a col 5)
    const viewport = { w: 390, h: 720 };
    const bounds = computeRouteBounds(expectedChainKeys, scrolled.measuredCards)!;
    expect(bounds.l).toBeLessThan(50);
    expect(bounds.r).toBeGreaterThan(850);
    const fit = fitRectTransform(bounds, {
      viewport,
      content: { w: scrolled.svgSize.width, h: scrolled.svgSize.height },
      minScale: computeMinScale(scrolled.svgSize.width, viewport.w, 12),
      margin: 16,
      topInset: 38,
      bottomInset: 96,
    });
    expect(bounds.l * fit.scale + fit.tx).toBeGreaterThanOrEqual(10);
    expect(bounds.r * fit.scale + fit.tx).toBeLessThanOrEqual(viewport.w - 10);
  });
});
