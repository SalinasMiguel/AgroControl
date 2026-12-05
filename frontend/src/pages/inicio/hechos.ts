import type { Labor } from '../../features/labores/models/Labor';

export interface Hecho { clave: string | number; texto: string; hecho: boolean }
export interface GrupoHechos { clave: string | number; titulo: string; items: Hecho[] }

const TEXTO_LABOR: Record<string, string> = {
  SIEMBRA: 'Siembra', FERTILIZACION: 'Abonado', FUMIGACION: 'Fumigación', RIEGO: 'Riego',
  CONTROL_MALEZAS: 'Control de malezas', COSECHA: 'Cosecha', OTRA: 'Otra labor',
};

export const porcentaje = (items: Hecho[]) =>
  items.length === 0 ? 0 : Math.round((items.filter((i) => i.hecho).length / items.length) * 100);

/** Las labores sin las canceladas, en orden de fecha. Las repetidas llevan su fecha para distinguirlas. */
export function hechosDeLabores(labores: Labor[], fecha: (iso: string) => string): Hecho[] {
  const vigentes = labores.filter((l) => l.estado !== 'CANCELADA').sort((a, b) => a.fechaPlan.localeCompare(b.fechaPlan));
  return vigentes.map((l) => {
    const nombre = TEXTO_LABOR[l.tipo] ?? l.tipo.replace(/_/g, ' ').toLowerCase();
    const repetida = vigentes.filter((x) => x.tipo === l.tipo).length > 1;
    return { clave: l.id, texto: repetida ? `${nombre} (${fecha(l.fechaPlan)})` : nombre, hecho: l.estado === 'EJECUTADA' };
  });
}

/** Un grupo por parcela: nunca se mezclan las tareas de todo el campo en un solo número. */
export function hechosPorParcela(labores: Labor[], titulo: (parcelaId: number) => string, fecha: (iso: string) => string): GrupoHechos[] {
  return [...new Set(labores.map((l) => l.parcelaId))]
    .map((id) => ({ clave: id, titulo: titulo(id), items: hechosDeLabores(labores.filter((l) => l.parcelaId === id), fecha) }))
    .filter((g) => g.items.length > 0)
    .sort((a, b) => porcentaje(a.items) - porcentaje(b.items) || a.titulo.localeCompare(b.titulo));
}
