import { describe, expect, it } from 'vitest';
import { MOBILE_MAP_MODES, PRIMARY_TABS, nextViewOnTabKey, panelIdFor, tabIdFor } from './ViewToggle';

describe('pestañas principales y modos mobile', () => {
  it('expone las etiquetas "Mi carrera" y "¿Qué me puedo anotar?" en las pestañas principales', () => {
    expect(PRIMARY_TABS.map((t) => t.label)).toEqual(['Mi carrera', '¿Qué me puedo anotar?']);
    expect(tabIdFor('mapa')).toBe('tab-mi-carrera');
    expect(panelIdFor('mapa')).toBe('panel-mi-carrera');
    expect(tabIdFor('lista')).toBe('tab-anotarme');
    expect(panelIdFor('lista')).toBe('panel-anotarme');
  });

  it('expone las opciones "Por años" y "Mapa de rutas" para el interruptor mobile', () => {
    expect(MOBILE_MAP_MODES.map((m) => m.label)).toEqual(['Por años', 'Mapa de rutas']);
  });

  it('navega circularmente con ArrowLeft y ArrowRight, y salta al inicio/fin con Home y End', () => {
    expect(nextViewOnTabKey('mapa', 'ArrowRight')).toBe('lista');
    expect(nextViewOnTabKey('lista', 'ArrowRight')).toBe('mapa');
    expect(nextViewOnTabKey('mapa', 'ArrowLeft')).toBe('lista');
    expect(nextViewOnTabKey('lista', 'ArrowLeft')).toBe('mapa');
    expect(nextViewOnTabKey('lista', 'Home')).toBe('mapa');
    expect(nextViewOnTabKey('mapa', 'End')).toBe('lista');
    expect(nextViewOnTabKey('mapa', 'Enter')).toBeNull();
    expect(nextViewOnTabKey('mapa', 'Tab')).toBeNull();
  });
});
