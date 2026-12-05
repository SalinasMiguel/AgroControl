import { describe, expect, it } from 'vitest';
import { hectareas, insertarPunto, kmlDe, perimetroM, poligonoDeKml, seCruza, solapeHa, superficieTexto, type Punto } from '../geo';

describe('superficie del contorno', () => {
  it('muestra metros cuadrados y hectáreas', () => {
    expect(superficieTexto(40)).toBe('400.000 m² · 40,00 ha');
    expect(superficieTexto(0.25)).toBe('2.500 m² · 0,25 ha');
  });

  it('un cuadrado de ~100 m de lado da ~1 ha', () => {
    const lado = 100 / 111_320; // grados de latitud por 100 m
    const cuadrado: Punto[] = [[0, 0], [0, lado], [lado, lado], [lado, 0]];
    expect(hectareas(cuadrado)).toBeCloseTo(1, 1);
  });

  it('agrega un punto en el medio de un lado', () => {
    const p: Punto[] = [[0, 0], [0, 1], [1, 1]];
    expect(insertarPunto(p, 0, [0, 0.5])).toEqual([[0, 0], [0, 0.5], [0, 1], [1, 1]]);
    expect(insertarPunto(p, 2, [0.5, 0.5])).toEqual([[0, 0], [0, 1], [1, 1], [0.5, 0.5]]);
  });
});

describe('validaciones del contorno', () => {
  it('detecta el contorno en moño', () => {
    expect(seCruza([[0, 0], [0, 1], [1, 1], [1, 0]])).toBe(false);
    expect(seCruza([[0, 0], [1, 1], [0, 1], [1, 0]])).toBe(true);
  });

  it('perímetro de un cuadrado de ~100 m es ~400 m', () => {
    const l = 100 / 111_320;
    expect(perimetroM([[0, 0], [0, l], [l, l], [l, 0]])).toBeCloseTo(400, -1);
  });

  it('mide cuánto se montan dos lotes', () => {
    const l = 100 / 111_320; // 1 ha cada uno, corridos medio lado: comparten ~0,5 ha
    const a: Punto[] = [[0, 0], [0, l], [l, l], [l, 0]];
    const b: Punto[] = [[0, l / 2], [0, l * 1.5], [l, l * 1.5], [l, l / 2]];
    expect(solapeHa(a, b)).toBeCloseTo(0.5, 1);
    expect(solapeHa(a, [[5, 5], [5, 6], [6, 6]])).toBe(0);
  });
});

describe('exportar KML', () => {
  it('se vuelve a leer igual con poligonoDeKml', () => {
    const contorno: Punto[] = [[-17.32, -63.17], [-17.32, -63.16], [-17.33, -63.16]];
    const kml = kmlDe([{ nombre: 'San José · P-01 <A&B>', detalle: '40 ha', contorno }]);
    expect(kml).toContain('San José · P-01 &lt;A&amp;B&gt;');
    expect(kml).toContain('-63.17,-17.32,0'); // lng,lat
    expect(poligonoDeKml(kml)).toEqual(contorno);
  });
});
