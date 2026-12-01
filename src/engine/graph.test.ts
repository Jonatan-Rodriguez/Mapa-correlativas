import { describe, expect, it } from 'vitest';
import {
  dependencyEdges,
  directPrereqCodes,
  directUnlocks,
  relatedCodes,
  transitivePrereqCodes,
  transitiveUnlocks,
} from './graph';
import { fixture } from './fixture';
import tuds from '../data/careers/tuds.json';
import type { Career } from './types';

const career = tuds as Career;
const codes = (deps: { subject: { code: string } }[]) => deps.map((d) => d.subject.code).sort();

describe('unlocks', () => {
  it('directos: Algoritmos y ProgramaciÃ³n I desbloquea 1704 y 1706', () => {
    expect(codes(directUnlocks(career, '1701'))).toEqual(['1704', '1706']);
  });

  it('directos: InglÃ©s TÃ©cnico desbloquea Base de Datos e Ing. de Software I', () => {
    expect(codes(directUnlocks(career, '1738'))).toEqual(['1717', '1718']);
  });

  it('incluye opciones de slots y marca el slot', () => {
    const deps = directUnlocks(career, '1703');
    expect(codes(deps)).toEqual(['1243', '1706']);
    expect(deps.find((d) => d.subject.code === '1243')?.slotId).toBe('1740');
    expect(deps.find((d) => d.subject.code === '1706')?.slotId).toBeNull();
  });

  it('materia final no desbloquea nada', () => {
    expect(directUnlocks(career, '1718')).toEqual([]);
    expect(transitiveUnlocks(career, '1718')).toEqual([]);
  });

  it('transitivos: cadena completa de 1701, sin repetidos', () => {
    const chain = codes(transitiveUnlocks(career, '1701'));
    expect(chain).toEqual(
      ['1704', '1706', '1709', '1718', '1739', '1710', '1715', '1717', '1849'].sort(),
    );
    expect(new Set(chain).size).toBe(chain.length);
  });

  it('transitivos con opciÃ³n OR y slot (fixture)', () => {
    expect(codes(transitiveUnlocks(fixture, 'A'))).toEqual(['O1', 'X', 'Y', 'Z']);
    expect(codes(transitiveUnlocks(fixture, 'B'))).toEqual(['X', 'Y']);
    expect(codes(directUnlocks(fixture, 'C'))).toEqual(['X']);
  });
});

describe('prerrequisitos', () => {
  it('directos sin repetir en todas las opciones', () => {
    expect(directPrereqCodes(fixture.subjects[3])).toEqual(['A', 'B', 'C']);
  });

  it('transitivos de Sistemas Operativos', () => {
    expect(transitivePrereqCodes(career, '1715').sort()).toEqual(['1700', '1701', '1704', '1707', '1709']);
  });
});

describe('relatedCodes y dependencyEdges', () => {
  it('relatedCodes separa ancestros y descendientes', () => {
    const { ancestors, descendants } = relatedCodes(career, '1709');
    expect([...ancestors].sort()).toEqual(['1701', '1704']);
    expect([...descendants].sort()).toEqual(['1715', '1717']);
  });

  it('relatedCodes de una materia sin relaciones devuelve conjuntos vacÃ­os', () => {
    const { ancestors, descendants } = relatedCodes(career, '591');
    expect(ancestors.size).toBe(0);
    expect(descendants.size).toBe(0);
  });

  it('dependencyEdges cubre todas las correlativas, sin repetidos y con extremos existentes', () => {
    const edges = dependencyEdges(career);
    const ids = edges.map((e) => `${e.from}>${e.to}`);
    expect(new Set(ids).size).toBe(ids.length);
    const expected = career.subjects.concat(career.slots.flatMap((s) => s.options)).flatMap((s) => s.prereqs.flat()).length;
    expect(edges).toHaveLength(expected);
    expect(ids).toContain('1701>1706');
    expect(ids).toContain('1704>1739');
  });

  it('dependencyEdges no duplica cÃ³digos repetidos entre opciones (fixture)', () => {
    const ids = dependencyEdges(fixture).map((e) => `${e.from}>${e.to}`);
    expect(ids.sort()).toEqual(['A>O1', 'A>X', 'B>X', 'C>X', 'O1>Z', 'X>Y']);
  });
});


