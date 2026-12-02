import { relatedCodes } from '../engine';
import type { Career, SlotChoices } from '../engine';
import { selectionForCode, selectionKey } from './meta';
import type { Selection } from './meta';
import type { Rect } from './routing';

export const MAX_SCALE = 1.6;
export const MIN_SCALE_FLOOR = 0.25;
export const SEMANTIC_ZOOM_THRESHOLD = 0.65;

export interface Transform {
  tx: number;
  ty: number;
  scale: number;
}

export interface Size {
  w: number;
  h: number;
}

/** Escala mínima que hace entrar el ancho total del mapa dentro del ancho visible con margen. */
export function computeMinScale(contentW: number, viewportW: number, margin = 12): number {
  if (contentW <= 0 || viewportW <= 0) return 1;
  const available = Math.max(40, viewportW - margin * 2);
  const raw = available / contentW;
  return Math.max(MIN_SCALE_FLOOR, Math.min(1, raw));
}

export function clampScale(scale: number, minScale: number, maxScale = MAX_SCALE): number {
  const lo = Math.min(minScale, maxScale);
  const hi = Math.max(minScale, maxScale);
  return Math.max(lo, Math.min(hi, scale));
}

/**
 * Limita el desplazamiento (tx, ty) para que el mapa nunca se pierda de vista,
 * permitiendo centrar cualquier borde del mapa sobre el área libre por encima de la hoja inferior.
 */
export function clampPan(
  tx: number,
  ty: number,
  scale: number,
  content: Size,
  viewport: Size,
  insets: { top?: number; bottom?: number } = {},
): { tx: number; ty: number } {
  const topInset = insets.top ?? 0;
  const bottomInset = insets.bottom ?? 0;
  const visibleH = Math.max(60, viewport.h - topInset - bottomInset);

  const sw = content.w * scale;
  const sh = content.h * scale;

  // Mantiene al menos una fracción visible del mapa dentro del área libre
  const keepX = Math.min(Math.max(72, viewport.w * 0.3), sw);
  const minTx = Math.min((viewport.w - sw) / 2, keepX - sw);
  const maxTx = Math.max((viewport.w - sw) / 2, viewport.w - keepX);

  const keepY = Math.min(Math.max(64, visibleH * 0.3), sh);
  const centeredY = topInset + (visibleH - sh) / 2;
  const minTy = Math.min(centeredY, topInset + keepY - sh);
  const maxTy = Math.max(centeredY, topInset + visibleH - keepY);

  return {
    tx: Math.max(minTx, Math.min(maxTx, tx)),
    ty: Math.max(minTy, Math.min(maxTy, ty)),
  };
}

/** Aplica zoom alrededor de un punto focal (fx, fy) en coordenadas del viewport y limita el paneo. */
export function zoomAtPoint(
  current: Transform,
  nextRawScale: number,
  focal: { x: number; y: number },
  minScale: number,
  content: Size,
  viewport: Size,
  insets: { top?: number; bottom?: number } = {},
  maxScale = MAX_SCALE,
): Transform {
  const scale = clampScale(nextRawScale, minScale, maxScale);
  const wx = (focal.x - current.tx) / current.scale;
  const wy = (focal.y - current.ty) / current.scale;
  const rawTx = focal.x - wx * scale;
  const rawTy = focal.y - wy * scale;
  const clamped = clampPan(rawTx, rawTy, scale, content, viewport, insets);
  return { tx: clamped.tx, ty: clamped.ty, scale };
}

/** Claves de tarjetas (`s:...` / `o:...`) de toda la cadena (correlativas y dependientes transitivas) de una selección. */
export function chainCardKeys(career: Career, choices: SlotChoices, sel: Selection): Set<string> {
  let codes: string[] = [];
  if (sel.kind === 'subject') {
    codes = [sel.code];
  } else {
    const slot = career.slots.find((s) => s.id === sel.id);
    if (slot) {
      const chosen = slot.options.find((o) => o.code === choices[slot.id]);
      codes = chosen ? [chosen.code] : slot.options.map((o) => o.code);
    }
  }

  const keys = new Set<string>([selectionKey(sel)]);
  for (const code of codes) {
    const { ancestors, descendants } = relatedCodes(career, code);
    ancestors.forEach((c) => keys.add(selectionKey(selectionForCode(career, c))));
    descendants.forEach((c) => keys.add(selectionKey(selectionForCode(career, c))));
  }
  return keys;
}

/** Calcula el rectángulo envolvente de un conjunto de claves de tarjetas en coordenadas del mapa. */
export function computeRouteBounds(
  keys: Iterable<string>,
  cardRects: ReadonlyMap<string, Rect>,
): Rect | null {
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  let count = 0;

  for (const key of keys) {
    const box = cardRects.get(key);
    if (!box) continue;
    l = Math.min(l, box.l);
    t = Math.min(t, box.t);
    r = Math.max(r, box.r);
    b = Math.max(b, box.b);
    count += 1;
  }

  return count > 0 ? { l, t, r, b } : null;
}

export interface FitOptions {
  viewport: Size;
  content: Size;
  minScale: number;
  maxScale?: number;
  margin?: number;
  topInset?: number;
  bottomInset?: number;
}

/**
 * Calcula la transformación (tx, ty, scale) que encuadra y centra `rect` dentro del área libre
 * (descontando barra superior y hoja inferior), respetando límites de escala y paneo.
 */
export function fitRectTransform(rect: Rect, opts: FitOptions): Transform {
  const margin = opts.margin ?? 16;
  const topInset = opts.topInset ?? 0;
  const bottomInset = opts.bottomInset ?? 0;
  const maxScale = opts.maxScale ?? MAX_SCALE;

  const availW = Math.max(40, opts.viewport.w - margin * 2);
  const availH = Math.max(40, opts.viewport.h - topInset - bottomInset - margin * 2);
  const rectW = Math.max(1, rect.r - rect.l);
  const rectH = Math.max(1, rect.b - rect.t);

  const idealScale = Math.min(availW / rectW, availH / rectH);
  const scale = clampScale(idealScale, opts.minScale, maxScale);

  const cx = (rect.l + rect.r) / 2;
  const cy = (rect.t + rect.b) / 2;
  const targetCenterX = opts.viewport.w / 2;
  const targetCenterY = topInset + margin + availH / 2;

  const rawTx = targetCenterX - cx * scale;
  const rawTy = targetCenterY - cy * scale;
  const clamped = clampPan(rawTx, rawTy, scale, opts.content, opts.viewport, {
    top: topInset,
    bottom: bottomInset,
  });

  return { tx: clamped.tx, ty: clamped.ty, scale };
}

/**
 * Desplaza mínimamente (tx, ty) SIN cambiar `current.scale` para que `card` quede visible
 * por encima de la hoja inferior y debajo de la barra superior.
 */
export function panCardIntoView(
  card: Rect,
  current: Transform,
  content: Size,
  viewport: Size,
  insets: { top?: number; bottom?: number; margin?: number } = {},
): Transform {
  const top = (insets.top ?? 0) + (insets.margin ?? 12);
  const bottomLimit = viewport.h - (insets.bottom ?? 0) - (insets.margin ?? 12);
  const leftLimit = insets.margin ?? 12;
  const rightLimit = viewport.w - (insets.margin ?? 12);

  const s = current.scale;
  const screenL = card.l * s + current.tx;
  const screenR = card.r * s + current.tx;
  const screenT = card.t * s + current.ty;
  const screenB = card.b * s + current.ty;

  let dx = 0;
  if (screenR - screenL > rightLimit - leftLimit) {
    dx = (leftLimit + rightLimit) / 2 - (screenL + screenR) / 2;
  } else if (screenL < leftLimit) {
    dx = leftLimit - screenL;
  } else if (screenR > rightLimit) {
    dx = rightLimit - screenR;
  }

  let dy = 0;
  if (screenB - screenT > Math.max(40, bottomLimit - top)) {
    dy = top - screenT;
  } else if (screenB > bottomLimit) {
    dy = bottomLimit - screenB;
  } else if (screenT < top) {
    dy = top - screenT;
  }

  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return current;

  const clamped = clampPan(current.tx + dx, current.ty + dy, s, content, viewport, {
    top: insets.top ?? 0,
    bottom: insets.bottom ?? 0,
  });
  return { tx: clamped.tx, ty: clamped.ty, scale: s };
}
