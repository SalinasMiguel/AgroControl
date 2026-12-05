import { sinTildes } from '../../shared/navegacion/secciones';

// Orientación general por cultivo, sin dosis: la dosis depende del análisis de suelo.
export interface Abono { nombre: string; cuando: string; clave: RegExp }

const FOSFATADO: Abono = { nombre: 'Fosfatado (MAP, DAP o superfosfato)', cuando: 'a la siembra, cerca de la semilla', clave: /fosfat|\bmap\b|\bdap\b|18-46|11-52/ };
const POTASIO: Abono = { nombre: 'Potásico (cloruro de potasio)', cuando: 'antes o a la siembra, si el suelo es pobre en potasio', clave: /potasi|\bkcl\b/ };
const urea = (cuando: string): Abono => ({ nombre: 'Nitrogenado (urea o sulfato de amonio)', cuando, clave: /urea|amonio|nitrogen/ });
const INOCULANTE: Abono = { nombre: 'Inoculante para leguminosas', cuando: 'en la semilla, el día de la siembra', clave: /inocul|rhizob/ };

const POR_CULTIVO: { cultivo: RegExp; abonos: Abono[]; ojo?: string }[] = [
  { cultivo: /soya|soja/, abonos: [INOCULANTE, FOSFATADO, POTASIO], ojo: 'La soya toma nitrógeno del aire: normalmente no necesita urea.' },
  { cultivo: /frejol|frijol|poroto|mani/, abonos: [INOCULANTE, FOSFATADO, POTASIO] },
  { cultivo: /maiz/, abonos: [FOSFATADO, urea('con 4 a 6 hojas, con el suelo húmedo'), POTASIO] },
  { cultivo: /sorgo/, abonos: [FOSFATADO, urea('entre los 25 y 35 días')] },
  { cultivo: /trigo|avena|cebada/, abonos: [FOSFATADO, urea('al macollaje')] },
  { cultivo: /arroz/, abonos: [FOSFATADO, urea('repartido: macollaje e inicio de panoja'), POTASIO] },
  { cultivo: /girasol/, abonos: [FOSFATADO, urea('poco, con 6 a 8 hojas'), { nombre: 'Boro', cuando: 'antes del botón floral, si falta en el suelo', clave: /\bboro\b/ }] },
  { cultivo: /cana/, abonos: [FOSFATADO, urea('al brotar o después del corte'), POTASIO] },
];

export function sugerirAbonos(cultivo: string) {
  const nombre = sinTildes(cultivo);
  return POR_CULTIVO.find((c) => c.cultivo.test(nombre)) ?? null;
}

/** Los insumos del almacén que corresponden a un abono sugerido y tienen stock. */
export function enAlmacen<T extends { nombre: string; stockActual: number }>(abono: Abono, insumos: T[]): T[] {
  return insumos.filter((i) => i.stockActual > 0 && abono.clave.test(sinTildes(i.nombre)));
}
