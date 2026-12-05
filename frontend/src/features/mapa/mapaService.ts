import { apiFetch } from '../../api/apiClient';

import type { Punto } from './geo';
export type { Punto } from './geo';
export interface ParcelaGeo { id: number; codigo: string; predio: string; areaHa: number | null; latitud: number | null; longitud: number | null; contorno: Punto[] | null; campanaId: number | null; cultivo: string | null }
export interface IncidenciaGeo { id: number; parcelaId: number; tipo: string; gravedad: string; estado: string; descripcion: string; fecha: string; latitud: number; longitud: number; gpsDeFoto: boolean }
export interface PlagaZona { latitud: number; longitud: number; tipo: string; reportes: number; empresas: number }
export interface Mapa { parcelas: ParcelaGeo[]; incidencias: IncidenciaGeo[]; plagasZona: PlagaZona[] }

export const mapaService = {
  mapa: (signal?: AbortSignal) => apiFetch<Mapa>('/mapa', { signal }),
  ubicar: (id: number, contorno: Punto[], actualizarArea: boolean) =>
    apiFetch<ParcelaGeo>(`/parcelas/${id}/geo`, { method: 'PUT', body: JSON.stringify({ contorno, actualizarArea }) }),
  ubicarFoto: (incidenciaId: number, fotoId: number, latitud: number, longitud: number) =>
    apiFetch<void>(`/incidencias/${incidenciaId}/fotos/${fotoId}/ubicacion`, { method: 'PUT', body: JSON.stringify({ latitud, longitud }) }),
};

export { COLOR_CULTIVO, hectareas, insertarPunto, kmlDe, metrosTexto, perimetroM, poligonoDeKml, seCruza, solapeHa, superficieTexto } from './geo';
