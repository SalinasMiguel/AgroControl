import { describe, expect, it } from 'vitest';
import type { Labor } from '../../../features/labores/models/Labor';
import { hechosPorParcela, porcentaje } from '../hechos';

const labor = (id: number, parcelaId: number, tipo: string, estado: Labor['estado'], fechaPlan = '2026-12-01') =>
  ({ id, campanaId: 1, parcelaId, tipo, estado, fechaPlan, fechaEjecucion: null, motivoCancelacion: null }) as Labor;

describe('hechosPorParcela', () => {
  it('separa por parcela, ignora canceladas y pone primero la más atrasada', () => {
    const grupos = hechosPorParcela([
      labor(1, 1, 'RIEGO', 'EJECUTADA'), labor(2, 1, 'FERTILIZACION', 'EJECUTADA'), labor(3, 1, 'SIEMBRA', 'EN_CURSO'),
      labor(4, 2, 'SIEMBRA', 'PLANIFICADA'), labor(5, 2, 'RIEGO', 'CANCELADA'),
    ], (id) => `P${id}`, (f) => f);
    expect(grupos.map((g) => [g.titulo, porcentaje(g.items)])).toEqual([['P2', 0], ['P1', 67]]);
    expect(grupos[1].items.map((i) => [i.texto, i.hecho])).toEqual([['Riego', true], ['Abonado', true], ['Siembra', false]]);
  });

  it('distingue por fecha las labores repetidas', () => {
    const [grupo] = hechosPorParcela([labor(1, 1, 'RIEGO', 'EJECUTADA', '2026-11-01'), labor(2, 1, 'RIEGO', 'PLANIFICADA')], String, (f) => f);
    expect(grupo.items.map((i) => i.texto)).toEqual(['Riego (2026-11-01)', 'Riego (2026-12-01)']);
  });
});
