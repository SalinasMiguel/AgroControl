import { describe, expect, it } from 'vitest';
import { enAlmacen, sugerirAbonos } from '../abonos';

describe('sugerirAbonos', () => {
  it('a la soya no le sugiere urea y al maíz sí, con o sin tilde', () => {
    expect(sugerirAbonos('Soya')!.abonos.some((a) => /urea/.test(a.nombre))).toBe(false);
    expect(sugerirAbonos('MAÍZ')!.abonos.some((a) => /urea/.test(a.nombre))).toBe(true);
    expect(sugerirAbonos('Quinua')).toBeNull();
  });

  it('señala solo lo que hay en el almacén', () => {
    const urea = sugerirAbonos('maiz')!.abonos.find((a) => /urea/.test(a.nombre))!;
    const insumos = [{ nombre: 'Urea 46%', stockActual: 5 }, { nombre: 'Urea vieja', stockActual: 0 }, { nombre: 'Glifosato', stockActual: 9 }];
    expect(enAlmacen(urea, insumos).map((i) => i.nombre)).toEqual(['Urea 46%']);
  });
});
