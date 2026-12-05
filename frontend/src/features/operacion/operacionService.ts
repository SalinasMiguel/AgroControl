import { apiFetch } from '../../api/apiClient';
import { campanaService } from '../campanas/services/campanaService';
import { etiquetaCampana } from '../campanas/utils/etiquetas';
import { cultivoService } from '../cultivos/services/cultivoService';
import { parcelaService } from '../parcelas/services/parcelaService';
import { predioService } from '../predios/services/predioService';

export type TipoMaquina = 'TRACTOR' | 'COSECHADORA' | 'PULVERIZADORA' | 'SEMBRADORA' | 'CAMION' | 'CAMIONETA' | 'OTRO';
export const TIPOS_MAQUINA: Record<TipoMaquina, string> = {
  TRACTOR: 'Tractor', COSECHADORA: 'Cosechadora', PULVERIZADORA: 'Pulverizadora', SEMBRADORA: 'Sembradora',
  CAMION: 'Camión', CAMIONETA: 'Camioneta', OTRO: 'Otro',
};

export interface Maquina {
  id: number; nombre: string; tipo: TipoMaquina; marca: string | null; modelo: string | null; anio: number | null;
  horometro: number; costoHoraBs: number | null; intervaloMantHoras: number; ultimoMantHoras: number; activa: boolean;
  proximoMantenimiento: number; horasParaMantenimiento: number; estadoMantenimiento: 'OK' | 'PRONTO' | 'VENCIDO';
}
export interface Uso { id: number; campanaId: number | null; fecha: string; horas: number; hectareas: number | null; dieselL: number | null; tarea: string | null; operador: string | null }
export interface Mantenimiento { id: number; fecha: string; horometro: number; tipo: 'PREVENTIVO' | 'CORRECTIVO'; descripcion: string; costoBs: number | null }
export interface Historial {
  usos: Uso[]; mantenimientos: Mantenimiento[];
  resumen: { horas: number; diesel_l: number; hectareas: number; litros_por_hora: number | null; litros_por_ha: number | null };
}
export interface Trabajador { id: number; nombre: string; ci: string | null; telefono: string | null; tarifaDiaBs: number; activo: boolean; porPagarBs: number; motivoInactividad: string | null }
export interface Jornal { id: number; trabajadorId: number; trabajador: string; campanaId: number | null; fecha: string; dias: number; tarea: string | null; montoBs: number; pagado: boolean }
export interface Contratista { id: number; nombre: string; telefono: string | null; servicio: string | null; totalBs: number; pagadoBs: number; saldoBs: number }
export interface Servicio { id: number; contratistaId: number; contratista: string; campanaId: number | null; fecha: string; descripcion: string; hectareas: number | null; montoBs: number; pagadoBs: number; saldoBs: number }

const post = <T,>(url: string, body: unknown, sinSenal?: string) => apiFetch<T>(url, { method: 'POST', body: JSON.stringify(body), sinSenal });

export const operacionService = {
  maquinas: (signal?: AbortSignal) => apiFetch<Maquina[]>('/maquinas', { signal }),
  crearMaquina: (data: Partial<Maquina>) => post<Maquina>('/maquinas', data),
  editarMaquina: (id: number, data: Partial<Maquina>) => apiFetch<Maquina>(`/maquinas/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  historial: (id: number, signal?: AbortSignal) => apiFetch<Historial>(`/maquinas/${id}/historial`, { signal }),
  registrarUso: (id: number, data: Record<string, unknown>) => post<Uso>(`/maquinas/${id}/usos`, data, 'Horas de máquina'),
  registrarMantenimiento: (id: number, data: Record<string, unknown>) => post<Mantenimiento>(`/maquinas/${id}/mantenimientos`, data),

  trabajadores: (signal?: AbortSignal) => apiFetch<Trabajador[]>('/personal/trabajadores', { signal }),
  crearTrabajador: (data: Record<string, unknown>) => post<Trabajador>('/personal/trabajadores', data),
  editarTrabajador: (id: number, data: Partial<Trabajador>) => apiFetch<Trabajador>(`/personal/trabajadores/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  pagarJornales: (id: number) => post<{ pagadoBs: number }>(`/personal/trabajadores/${id}/pagar`, {}),
  jornales: (signal?: AbortSignal) => apiFetch<Jornal[]>('/personal/jornales', { signal }),
  registrarJornal: (data: Record<string, unknown>) => post<Jornal>('/personal/jornales', data, 'Jornal'),
  contratistas: (signal?: AbortSignal) => apiFetch<Contratista[]>('/personal/contratistas', { signal }),
  crearContratista: (data: Record<string, unknown>) => post<Contratista>('/personal/contratistas', data),
  servicios: (signal?: AbortSignal) => apiFetch<Servicio[]>('/personal/servicios', { signal }),
  registrarServicio: (data: Record<string, unknown>) => post<Servicio>('/personal/servicios', data),
  pagarServicio: (id: number, montoBs: number) => post<Servicio>(`/personal/servicios/${id}/pagos`, { montoBs }),

  /** Campañas abiertas con su nombre legible, para elegir a cuál va el gasto. */
  async campanas(signal?: AbortSignal): Promise<{ id: number; etiqueta: string }[]> {
    const [campanas, predios, parcelas, cultivos] = await Promise.all([
      campanaService.listar(signal), predioService.listar(signal), parcelaService.listar(signal), cultivoService.listar(signal),
    ]);
    return campanas
      .filter((c) => c.estado === 'PLANIFICADA' || c.estado === 'EN_CURSO' || c.estado === 'FINALIZADA')
      .sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio))
      .map((c) => ({ id: c.id, etiqueta: `${etiquetaCampana(c, { predios, parcelas, cultivos })} (${c.fechaInicio.slice(0, 7)})` }));
  },
};

export const bs = (v: number | null | undefined) =>
  v == null ? '—' : `Bs ${v.toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
