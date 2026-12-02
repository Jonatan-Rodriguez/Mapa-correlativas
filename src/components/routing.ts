import type { Edge } from '../engine';

export interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface CardBox extends Rect {
  col: number;
}

export interface ColBox {
  col: number;
  l: number;
  r: number;
  headerBottom: number;
  cards: Rect[];
}

export interface ConnectionSpec {
  id: string;
  fromKey: string;
  toKey: string;
  pairs: Edge[];
}

export interface RoutedPath {
  id: string;
  fromKey: string;
  toKey: string;
  pairs: Edge[];
  points: { x: number; y: number }[];
  d: string;
}

interface Interval {
  t: number;
  b: number;
  unbounded?: boolean;
}

const f = (n: number) => Math.round(n * 10) / 10;

/** Convierte una polilínea ortogonal en un path SVG con esquinas redondeadas. */
export function pointsToRoundedPath(raw: { x: number; y: number }[], maxRadius = 7): string {
  // 1. Elimina puntos repetidos y colineales consecutivos
  const pts: { x: number; y: number }[] = [];
  for (const p of raw) {
    const last = pts[pts.length - 1];
    if (last && Math.abs(last.x - p.x) < 0.2 && Math.abs(last.y - p.y) < 0.2) continue;
    if (pts.length >= 2) {
      const prev = pts[pts.length - 2];
      const sameX = Math.abs(prev.x - last.x) < 0.2 && Math.abs(last.x - p.x) < 0.2;
      const sameY = Math.abs(prev.y - last.y) < 0.2 && Math.abs(last.y - p.y) < 0.2;
      if (sameX || sameY) {
        pts[pts.length - 1] = p;
        continue;
      }
    }
    pts.push(p);
  }
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${f(pts[0].x)} ${f(pts[0].y)}`;

  const parts: string[] = [`M${f(pts[0].x)} ${f(pts[0].y)}`];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len1 = Math.hypot(dx1, dy1);
    const len2 = Math.hypot(dx2, dy2);
    const r = Math.min(maxRadius, len1 / 2, len2 / 2);
    if (r < 0.5) {
      parts.push(`L${f(curr.x)} ${f(curr.y)}`);
      continue;
    }
    const sx = curr.x - (dx1 / len1) * r;
    const sy = curr.y - (dy1 / len1) * r;
    const ex = curr.x + (dx2 / len2) * r;
    const ey = curr.y + (dy2 / len2) * r;
    parts.push(`L${f(sx)} ${f(sy)} Q${f(curr.x)} ${f(curr.y)} ${f(ex)} ${f(ey)}`);
  }
  const end = pts[pts.length - 1];
  parts.push(`L${f(end.x)} ${f(end.y)}`);
  return parts.join(' ');
}

/** Espacios horizontales libres (entre tarjetas y debajo de la última) en una columna. */
function freeSlotsOfColumn(col: ColBox): Interval[] {
  const sorted = [...col.cards].sort((a, b) => a.t - b.t);
  const slots: Interval[] = [];
  if (sorted.length > 0 && sorted[0].t - col.headerBottom >= 10) {
    slots.push({ t: col.headerBottom + 2, b: sorted[0].t });
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const gapTop = sorted[i].b;
    const gapBot = sorted[i + 1].t;
    if (gapBot - gapTop >= 6) slots.push({ t: gapTop, b: gapBot });
  }
  const bottomStart = (sorted.length > 0 ? sorted[sorted.length - 1].b : col.headerBottom) + 10;
  slots.push({ t: bottomStart, b: bottomStart + 200, unbounded: true });
  return slots;
}

function intersectIntervals(a: Interval[], b: Interval[]): Interval[] {
  const out: Interval[] = [];
  for (const x of a) {
    for (const y of b) {
      const t = Math.max(x.t, y.t);
      const bot = Math.min(x.b, y.b);
      const unbounded = Boolean(x.unbounded && y.unbounded);
      if (unbounded || bot - t >= 6) {
        out.push({ t, b: unbounded ? t + 200 : bot, unbounded });
      }
    }
  }
  return out;
}

function nominalY(slot: Interval, targetY: number): number {
  if (slot.unbounded) return slot.t + 2;
  const pad = Math.min(4, (slot.b - slot.t) / 2);
  return Math.max(slot.t + pad, Math.min(slot.b - pad, targetY));
}

/**
 * Calcula rutas ortogonales con esquinas redondeadas que viajan por los espacios entre columnas
 * y entre tarjetas, asignando carriles distintos para evitar superposiciones.
 */
export function routeConnections(
  specs: ConnectionSpec[],
  cards: Map<string, CardBox>,
  columns: Map<number, ColBox>,
): { paths: RoutedPath[]; maxBottom: number } {
  const valid = specs.filter((s) => {
    const a = cards.get(s.fromKey);
    const b = cards.get(s.toKey);
    return a && b && s.fromKey !== s.toKey && b.col > a.col && b.l > a.r;
  });

  if (valid.length === 0) return { paths: [], maxBottom: 0 };

  // 1. Puertos verticales de salida y entrada repartidos sobre el borde de cada tarjeta
  const byOut = new Map<string, ConnectionSpec[]>();
  const byIn = new Map<string, ConnectionSpec[]>();
  for (const s of valid) {
    byOut.set(s.fromKey, [...(byOut.get(s.fromKey) ?? []), s]);
    byIn.set(s.toKey, [...(byIn.get(s.toKey) ?? []), s]);
  }
  const outY = new Map<string, number>();
  byOut.forEach((list, fromKey) => {
    const a = cards.get(fromKey) as CardBox;
    list.sort((u, v) => {
      const bu = cards.get(u.toKey) as CardBox;
      const bv = cards.get(v.toKey) as CardBox;
      return (bu.t + bu.b) / 2 - (bv.t + bv.b) / 2 || bu.col - bv.col;
    });
    list.forEach((s, i) => {
      const raw = a.t + ((i + 1) / (list.length + 1)) * (a.b - a.t);
      outY.set(s.id, Math.max(a.t + 8, Math.min(a.b - 8, raw)));
    });
  });

  const inY = new Map<string, number>();
  byIn.forEach((list, toKey) => {
    const b = cards.get(toKey) as CardBox;
    list.sort((u, v) => {
      const au = cards.get(u.fromKey) as CardBox;
      const av = cards.get(v.fromKey) as CardBox;
      return (au.t + au.b) / 2 - (av.t + av.b) / 2 || au.col - av.col;
    });
    list.forEach((s, i) => {
      const raw = b.t + ((i + 1) / (list.length + 1)) * (b.b - b.t);
      inY.set(s.id, Math.max(b.t + 8, Math.min(b.b - 8, raw)));
    });
  });

  // 2. Selección de huecos horizontales cuando una flecha salta columnas intermedias
  const colSlots = new Map<number, Interval[]>();
  columns.forEach((col, c) => colSlots.set(c, freeSlotsOfColumn(col)));

  // Para cada flecha que salta columnas k = a.col+1 .. b.col-1, elegimos el hueco horizontal en cada columna k
  interface HorizUsage {
    connId: string;
    col: number;
    slotKey: string;
    slot: Interval;
    prefY: number;
  }
  const horizUsages: HorizUsage[] = [];
  const connColSlot = new Map<string, Map<number, HorizUsage>>();

  for (const s of valid) {
    const a = cards.get(s.fromKey) as CardBox;
    const b = cards.get(s.toKey) as CardBox;
    if (b.col <= a.col + 1) continue;

    const y1 = outY.get(s.id) as number;
    const y2 = inY.get(s.id) as number;
    const midCols: number[] = [];
    for (let k = a.col + 1; k < b.col; k++) {
      if (colSlots.has(k)) midCols.push(k);
    }
    if (midCols.length === 0) continue;

    // ¿Existe un corredor horizontal recto compartido por todas las columnas intermedias?
    let shared = colSlots.get(midCols[0]) as Interval[];
    for (let i = 1; i < midCols.length; i++) {
      shared = intersectIntervals(shared, colSlots.get(midCols[i]) as Interval[]);
    }
    let bestShared: { slot: Interval; cost: number; y: number } | null = null;
    for (const slot of shared) {
      const y = nominalY(slot, (y1 + y2) / 2);
      const cost = Math.abs(y1 - y) + Math.abs(y - y2) + (slot.unbounded ? 8 : 0);
      if (!bestShared || cost < bestShared.cost) bestShared = { slot, cost, y };
    }

    // Alternativa escalonada: mejor hueco en cada columna intermedia
    const perCol: { col: number; slot: Interval; y: number }[] = [];
    let stepCost = 0;
    let prevY = y1;
    midCols.forEach((col, idx) => {
      const target = y1 + ((idx + 1) / (midCols.length + 1)) * (y2 - y1);
      const candidates = colSlots.get(col) as Interval[];
      let best = candidates[0];
      let bestScore = Infinity;
      for (const cand of candidates) {
        const cy = nominalY(cand, target);
        const score = Math.abs(prevY - cy) + Math.abs(cy - y2) * 0.5 + (cand.unbounded ? 8 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      const cy = nominalY(best, target);
      stepCost += Math.abs(prevY - cy) + (idx > 0 && Math.abs(prevY - cy) > 1 ? 20 : 0);
      prevY = cy;
      perCol.push({ col, slot: best, y: cy });
    });
    stepCost += Math.abs(prevY - y2);

    const mapForConn = new Map<number, HorizUsage>();
    if (bestShared && bestShared.cost <= stepCost + 18) {
      // Un único nivel horizontal a través de todas las columnas intermedias
      const key = `shared:${Math.round(bestShared.slot.t)}:${bestShared.slot.unbounded ? 'u' : Math.round(bestShared.slot.b)}`;
      for (const col of midCols) {
        const usage: HorizUsage = { connId: s.id, col, slotKey: key, slot: bestShared.slot, prefY: bestShared.y };
        horizUsages.push(usage);
        mapForConn.set(col, usage);
      }
    } else {
      for (const step of perCol) {
        const key = `col:${step.col}:${Math.round(step.slot.t)}:${step.slot.unbounded ? 'u' : Math.round(step.slot.b)}`;
        const usage: HorizUsage = { connId: s.id, col: step.col, slotKey: key, slot: step.slot, prefY: step.y };
        horizUsages.push(usage);
        mapForConn.set(step.col, usage);
      }
    }
    connColSlot.set(s.id, mapForConn);
  }

  // Reparte offsets Y distintos para flechas que comparten el mismo corredor horizontal
  const horizY = new Map<string, Map<number, number>>();
  const bySlotKey = new Map<string, HorizUsage[]>();
  for (const u of horizUsages) {
    const list = bySlotKey.get(u.slotKey) ?? [];
    if (!list.some((x) => x.connId === u.connId)) list.push(u);
    bySlotKey.set(u.slotKey, list);
  }
  bySlotKey.forEach((list) => {
    list.sort((a, b) => a.prefY - b.prefY || a.connId.localeCompare(b.connId));
    const slot = list[0].slot;
    list.forEach((u, idx) => {
      let y: number;
      if (slot.unbounded) {
        y = slot.t + 2 + idx * 6;
      } else {
        const margin = Math.min(3, (slot.b - slot.t) * 0.22);
        const span = Math.max(0, slot.b - slot.t - margin * 2);
        y = list.length === 1 ? nominalY(slot, u.prefY) : slot.t + margin + ((idx + 0.5) / list.length) * span;
      }
      for (const item of horizUsages) {
        if (item.connId === u.connId && item.slotKey === u.slotKey) {
          const m = horizY.get(u.connId) ?? new Map<number, number>();
          m.set(item.col, y);
          horizY.set(u.connId, m);
        }
      }
    });
  });

  // 3. Construye los tramos verticales en cada gutter entre columna g y g+1 y asigna carriles X sin solaparse
  interface VertSeg {
    connId: string;
    gutter: number;
    y1: number;
    y2: number;
    x: number;
  }
  const connVerts = new Map<string, VertSeg[]>();
  const byGutter = new Map<number, VertSeg[]>();

  for (const s of valid) {
    const a = cards.get(s.fromKey) as CardBox;
    const b = cards.get(s.toKey) as CardBox;
    const yStart = outY.get(s.id) as number;
    const yEnd = inY.get(s.id) as number;
    const segs: VertSeg[] = [];

    if (b.col === a.col + 1) {
      const seg: VertSeg = { connId: s.id, gutter: a.col, y1: yStart, y2: yEnd, x: 0 };
      segs.push(seg);
    } else {
      const ym = horizY.get(s.id);
      let currY = yStart;
      for (let g = a.col; g < b.col; g++) {
        const nextY = g === b.col - 1 ? yEnd : (ym?.get(g + 1) ?? yEnd);
        const seg: VertSeg = { connId: s.id, gutter: g, y1: currY, y2: nextY, x: 0 };
        segs.push(seg);
        currY = nextY;
      }
    }
    connVerts.set(s.id, segs);
    for (const seg of segs) {
      byGutter.set(seg.gutter, [...(byGutter.get(seg.gutter) ?? []), seg]);
    }
  }

  byGutter.forEach((segs, g) => {
    const leftCol = columns.get(g);
    const rightCol = columns.get(g + 1);
    const gLeft = leftCol ? leftCol.r : Math.max(...valid.filter((s) => cards.get(s.fromKey)?.col === g).map((s) => (cards.get(s.fromKey) as CardBox).r));
    const gRight = rightCol ? rightCol.l : Math.min(...valid.filter((s) => cards.get(s.toKey)?.col === g + 1).map((s) => (cards.get(s.toKey) as CardBox).l));

    // Asignación greedy de carriles: dos segmentos que no se solapan en Y pueden compartir carril
    segs.sort((u, v) => (u.y1 + u.y2) / 2 - (v.y1 + v.y2) / 2 || u.connId.localeCompare(v.connId));
    const tracks: { intervals: [number, number][]; segs: VertSeg[] }[] = [];
    for (const seg of segs) {
      const lo = Math.min(seg.y1, seg.y2) - 4;
      const hi = Math.max(seg.y1, seg.y2) + 4;
      let placed = false;
      for (const track of tracks) {
        if (track.intervals.every(([a, b]) => hi < a || lo > b)) {
          track.intervals.push([lo, hi]);
          track.segs.push(seg);
          placed = true;
          break;
        }
      }
      if (!placed) tracks.push({ intervals: [[lo, hi]], segs: [seg] });
    }

    const width = Math.max(0, gRight - gLeft);
    const padLeft = Math.min(9, Math.max(4, width * 0.3));
    const padRight = Math.min(10, Math.max(4, width * 0.34));
    const usable = Math.max(0, width - padLeft - padRight);
    const step = tracks.length <= 1 ? 0 : Math.min(4.5, usable / (tracks.length - 1));
    const totalSpan = step * (tracks.length - 1);
    const center = (gLeft + padLeft + (gRight - padRight)) / 2;
    const startX = center - totalSpan / 2;
    tracks.forEach((track, tIdx) => {
      const x = startX + tIdx * step;
      for (const seg of track.segs) seg.x = x;
    });
  });

  // 4. Ensambla la polilínea ortogonal final de cada conexión
  let maxBottom = 0;
  const paths: RoutedPath[] = valid.map((s) => {
    const a = cards.get(s.fromKey) as CardBox;
    const b = cards.get(s.toKey) as CardBox;
    const yStart = outY.get(s.id) as number;
    const yEnd = inY.get(s.id) as number;
    const segs = connVerts.get(s.id) as VertSeg[];

    const pts: { x: number; y: number }[] = [{ x: a.r, y: yStart }];
    for (const seg of segs) {
      pts.push({ x: seg.x, y: seg.y1 });
      pts.push({ x: seg.x, y: seg.y2 });
      maxBottom = Math.max(maxBottom, seg.y1, seg.y2);
    }
    pts.push({ x: b.l - 2, y: yEnd });
    maxBottom = Math.max(maxBottom, yStart, yEnd);

    return {
      id: s.id,
      fromKey: s.fromKey,
      toKey: s.toKey,
      pairs: s.pairs,
      points: pts,
      d: pointsToRoundedPath(pts, 5.5),
    };
  });

  return { paths, maxBottom };
}
