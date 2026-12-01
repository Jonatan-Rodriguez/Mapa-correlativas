import { describe, expect, it } from 'vitest';
import { pointsToRoundedPath, routeConnections } from './routing';
import type { CardBox, ColBox, ConnectionSpec, Rect } from './routing';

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
});
