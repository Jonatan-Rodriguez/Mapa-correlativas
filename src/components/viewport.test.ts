import { describe, expect, it } from 'vitest';
import type { Career } from '../engine';
import tuds from '../data/careers/tuds.json';
import type { Rect } from './routing';
import {
  MAX_SCALE,
  MIN_SCALE_FLOOR,
  chainCardKeys,
  clampPan,
  clampScale,
  computeMinScale,
  computeRouteBounds,
  fitRectTransform,
  panCardIntoView,
  zoomAtPoint,
} from './viewport';

const career = tuds as Career;

describe('computeMinScale y clampScale', () => {
  it('calcula la escala que hace entrar el mapa completo en el ancho de pantalla con margen', () => {
    const min = computeMinScale(940, 390, 12);
    expect(min).toBeCloseTo((390 - 24) / 940, 4);
    expect(min).toBeGreaterThan(MIN_SCALE_FLOOR);
    expect(min).toBeLessThan(1);
  });

  it('respeta el piso mínimo y no supera 1 si la pantalla ya es más ancha que el mapa', () => {
    expect(computeMinScale(5000, 320, 12)).toBe(MIN_SCALE_FLOOR);
    expect(computeMinScale(600, 1000, 12)).toBe(1);
  });

  it('clampScale acota entre minScale y MAX_SCALE (1,6)', () => {
    expect(clampScale(0.1, 0.39)).toBe(0.39);
    expect(clampScale(2.5, 0.39)).toBe(MAX_SCALE);
    expect(clampScale(0.85, 0.39)).toBe(0.85);
  });
});

describe('fitRectTransform (transformación de ajuste)', () => {
  const content = { w: 940, h: 720 };
  const viewport = { w: 390, h: 780 };
  const minScale = computeMinScale(content.w, viewport.w, 12);

  it('encuadra un rectángulo con margen y lo centra en el área libre', () => {
    const rect: Rect = { l: 180, t: 100, r: 560, b: 420 };
    const margin = 16;
    const t = fitRectTransform(rect, { viewport, content, minScale, margin });

    const screenL = rect.l * t.scale + t.tx;
    const screenR = rect.r * t.scale + t.tx;
    const screenCenterX = (screenL + screenR) / 2;

    expect(screenL).toBeGreaterThanOrEqual(margin - 0.5);
    expect(screenR).toBeLessThanOrEqual(viewport.w - margin + 0.5);
    expect(screenCenterX).toBeCloseTo(viewport.w / 2, 1);
  });

  it('respeta el límite superior de escala (1,6) en rutas chicas de una sola tarjeta', () => {
    const singleCard: Rect = { l: 200, t: 120, r: 352, b: 236 };
    const t = fitRectTransform(singleCard, { viewport, content, minScale, margin: 16 });
    expect(t.scale).toBeLessThanOrEqual(MAX_SCALE);
  });

  it('respeta el límite inferior minScale cuando el rectángulo abarca todo el mapa', () => {
    const full: Rect = { l: 0, t: 0, r: content.w, b: content.h };
    const t = fitRectTransform(full, { viewport, content, minScale, margin: 12 });
    expect(t.scale).toBeCloseTo(minScale, 4);
  });

  it('descuenta la altura de la hoja inferior (bottomInset) para que la ruta quede completa encima de la hoja', () => {
    const rect: Rect = { l: 100, t: 80, r: 720, b: 560 };
    const topInset = 36;
    const bottomInset = 340; // hoja expandida (~55 vh)
    const margin = 16;

    const t = fitRectTransform(rect, {
      viewport,
      content,
      minScale,
      margin,
      topInset,
      bottomInset,
    });

    const screenT = rect.t * t.scale + t.ty;
    const screenB = rect.b * t.scale + t.ty;
    const freeBottom = viewport.h - bottomInset - margin;

    expect(screenT).toBeGreaterThanOrEqual(topInset + margin - 0.5);
    expect(screenB).toBeLessThanOrEqual(freeBottom + 0.5);
    expect((screenT + screenB) / 2).toBeCloseTo((topInset + margin + freeBottom) / 2, 1);
  });
});

describe('clampPan, zoomAtPoint y panCardIntoView', () => {
  const content = { w: 940, h: 720 };
  const viewport = { w: 390, h: 780 };

  it('clampPan impide que el mapa se pierda fuera de la pantalla en las cuatro direcciones', () => {
    const farLeft = clampPan(-5000, 0, 1, content, viewport);
    // El borde derecho del mapa (tx + 940) sigue visible dentro del viewport
    expect(farLeft.tx + content.w).toBeGreaterThanOrEqual(72);

    const farRight = clampPan(5000, 0, 1, content, viewport);
    // El borde izquierdo del mapa (tx) no pasa del límite derecho permitido
    expect(farRight.tx).toBeLessThanOrEqual(viewport.w - 72);

    const farUp = clampPan(0, -5000, 1, content, viewport, { bottom: 100 });
    expect(farUp.ty + content.h).toBeGreaterThanOrEqual(64);

    const farDown = clampPan(0, 5000, 1, content, viewport, { bottom: 100 });
    expect(farDown.ty).toBeLessThanOrEqual(viewport.h - 100 - 64);
  });

  it('zoomAtPoint mantiene fijo el punto del mapa bajo el centro focal del pellizco', () => {
    const cur = { tx: -120, ty: -60, scale: 0.7 };
    const focal = { x: 195, y: 260 };
    const worldBeforeX = (focal.x - cur.tx) / cur.scale;
    const worldBeforeY = (focal.y - cur.ty) / cur.scale;

    const next = zoomAtPoint(cur, 1.1, focal, 0.38, content, viewport);
    const worldAfterX = (focal.x - next.tx) / next.scale;
    const worldAfterY = (focal.y - next.ty) / next.scale;

    expect(next.scale).toBeCloseTo(1.1, 4);
    expect(worldAfterX).toBeCloseTo(worldBeforeX, 3);
    expect(worldAfterY).toBeCloseTo(worldBeforeY, 3);
  });

  it('panCardIntoView desplaza la tarjeta por encima de la hoja SIN cambiar el zoom', () => {
    const cur = { tx: -40, ty: 0, scale: 0.9 };
    const coveredCard: Rect = { l: 80, t: 600, r: 232, b: 716 };
    const sheetH = 220;

    const next = panCardIntoView(coveredCard, cur, content, viewport, {
      top: 40,
      bottom: sheetH,
      margin: 14,
    });

    expect(next.scale).toBe(cur.scale);
    expect(coveredCard.b * next.scale + next.ty).toBeLessThanOrEqual(viewport.h - sheetH - 14 + 0.5);
  });
});

describe('chainCardKeys y computeRouteBounds (rectángulo de la ruta)', () => {
  it('incluye correlativas y dependientes transitivas de la materia seleccionada y calcula su envolvente exacta', () => {
    // 1709 (Estructura de Datos): necesita 1704 <- 1701 y desbloquea 1715 y 1717
    const keys = chainCardKeys(career, {}, { kind: 'subject', code: '1709' });
    expect([...keys].sort()).toEqual(['s:1701', 's:1704', 's:1709', 's:1715', 's:1717']);

    const rects = new Map<string, Rect>([
      ['s:1701', { l: 12, t: 150, r: 164, b: 266 }],
      ['s:1704', { l: 186, t: 40, r: 338, b: 156 }],
      ['s:1709', { l: 380, t: 160, r: 532, b: 276 }],
      ['s:1715', { l: 554, t: 520, r: 706, b: 636 }],
      ['s:1717', { l: 748, t: 40, r: 900, b: 156 }],
      ['s:592', { l: 0, t: 0, r: 999, b: 999 }], // fuera de la ruta: debe ignorarse
    ]);

    const bounds = computeRouteBounds(keys, rects);
    expect(bounds).toEqual({ l: 12, t: 40, r: 900, b: 636 });
  });

  it('mapea opciones de optativas a la tarjeta del slot correspondiente y devuelve null si no hay tarjetas', () => {
    // 1704 desbloquea la opción 1739 del slot 1740
    const keys = chainCardKeys(career, {}, { kind: 'subject', code: '1704' });
    expect(keys.has('o:1740')).toBe(true);
    expect(computeRouteBounds(['inexistente'], new Map())).toBeNull();
  });
});
