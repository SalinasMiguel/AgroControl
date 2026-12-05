import type { Seccion } from '../../features/auth/permisos';

// Un solo catálogo para todos los modos de navegación (barra, rueda, tarjetas, barra inferior y buscador).
export type Grupo = 'inicio' | 'campo' | 'almacen' | 'plata' | 'gestion';

export const GRUPOS: Record<Grupo, { nombre: string; color: string; claro: string; descripcion: string }> = {
  inicio: { nombre: 'Inicio', color: '#2f6f3e', claro: '#e6f2e4', descripcion: 'Su día de un vistazo' },
  campo: { nombre: 'Campo', color: '#2f6f3e', claro: '#e6f2e4', descripcion: 'Lotes, campañas, labores, mapa y clima' },
  almacen: { nombre: 'Almacén y equipos', color: '#b7791f', claro: '#fbf0d9', descripcion: 'Insumos, cosechas y maquinaria' },
  plata: { nombre: 'Costos', color: '#2b6cb0', claro: '#e2edf8', descripcion: 'Personal, contratistas y finanzas' },
  gestion: { nombre: 'Gestión', color: '#6b46c1', claro: '#eee8fa', descripcion: 'Usuarios, importar y auditoría' },
};

export interface ItemNav {
  seccion: Seccion;
  ruta: string;
  nombre: string;
  descripcion: string;
  grupo: Grupo;
  /** Palabras extra para el buscador */
  claves?: string;
}

export const SECCIONES: ItemNav[] = [
  { seccion: 'inicio', ruta: '/', nombre: 'Inicio', descripcion: 'Resumen, avisos y lo que viene', grupo: 'inicio', claves: 'panel tablero hoy' },
  { seccion: 'campanas', ruta: '/campanas', nombre: 'Campañas', descripcion: 'Qué se siembra, dónde y cuánto cuesta', grupo: 'campo', claves: 'siembra temporada costos margen' },
  { seccion: 'labores', ruta: '/labores', nombre: 'Labores', descripcion: 'Trabajo del día, órdenes y recetas', grupo: 'campo', claves: 'tareas fumigacion siembra orden receta' },
  { seccion: 'mapa', ruta: '/mapa', nombre: 'Mapa', descripcion: 'Sus lotes en la imagen satelital', grupo: 'campo', claves: 'satelite kml contorno ubicacion' },
  { seccion: 'clima', ruta: '/clima', nombre: 'Clima', descripcion: 'Lluvia y cuándo fumigar o sembrar', grupo: 'campo', claves: 'lluvia viento pronostico nasa' },
  { seccion: 'parcelas', ruta: '/parcelas', nombre: 'Parcelas', descripcion: 'Lotes y hectáreas', grupo: 'campo', claves: 'lotes hectareas' },
  { seccion: 'predios', ruta: '/predios', nombre: 'Predios', descripcion: 'Estancias y campos', grupo: 'campo', claves: 'estancia campo' },
  { seccion: 'cultivos', ruta: '/cultivos', nombre: 'Cultivos', descripcion: 'Soya, maíz, sorgo y más', grupo: 'campo' },
  { seccion: 'incidencias', ruta: '/incidencias', nombre: 'Incidencias', descripcion: 'Plagas y problemas con foto', grupo: 'campo', claves: 'plaga maleza problema foto' },
  { seccion: 'insumos', ruta: '/insumos', nombre: 'Insumos', descripcion: 'Stock, compras y almacenes', grupo: 'almacen', claves: 'stock compra almacen diesel semilla lote' },
  { seccion: 'cosechas', ruta: '/cosechas', nombre: 'Cosechas', descripcion: 'Toneladas y calidad', grupo: 'almacen', claves: 'grano toneladas humedad' },
  { seccion: 'maquinaria', ruta: '/maquinaria', nombre: 'Maquinaria', descripcion: 'Horas, diésel y mantenimiento', grupo: 'almacen', claves: 'tractor cosechadora horometro diesel' },
  { seccion: 'personal', ruta: '/personal', nombre: 'Personal', descripcion: 'Jornales y contratistas', grupo: 'plata', claves: 'jornal trabajador contratista pago' },
  { seccion: 'finanzas', ruta: '/finanzas', nombre: 'Finanzas', descripcion: 'Deudas, ventas y comparar campañas', grupo: 'plata', claves: 'pagar deuda venta dolar libro contador' },
  { seccion: 'importar', ruta: '/importar', nombre: 'Importar Excel', descripcion: 'Cargar todo desde una planilla', grupo: 'gestion', claves: 'excel planilla csv' },
  { seccion: 'usuarios', ruta: '/usuarios', nombre: 'Usuarios', descripcion: 'Quién entra y qué puede hacer', grupo: 'gestion', claves: 'cuentas roles' },
  { seccion: 'auditoria', ruta: '/auditoria', nombre: 'Auditoría', descripcion: 'Quién cambió qué y cuándo', grupo: 'gestion', claves: 'historial cambios' },
];

export const nombreDe = (item: ItemNav, rol?: string) => (item.seccion === 'labores' && rol === 'OPERARIO' ? 'Mis labores' : item.nombre);

export const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function buscar(items: ItemNav[], texto: string): ItemNav[] {
  const q = sinTildes(texto.trim());
  if (!q) return items;
  return items
    .map((i) => {
      const nombre = sinTildes(i.nombre);
      const resto = sinTildes(`${i.descripcion} ${i.claves ?? ''} ${GRUPOS[i.grupo].nombre}`);
      const puntos = nombre.startsWith(q) ? 3 : nombre.includes(q) ? 2 : q.split(/\s+/).every((p) => resto.includes(p)) ? 1 : 0;
      return { i, puntos };
    })
    .filter((x) => x.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .map((x) => x.i);
}
