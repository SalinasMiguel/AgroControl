export type EstadoLabor = 'PLANIFICADA' | 'ASIGNADA' | 'EN_CURSO' | 'EJECUTADA' | 'CANCELADA';

export interface Labor {
  id: number;
  campanaId: number;
  parcelaId: number;
  tipo: string;
  fechaPlan: string;
  fechaEjecucion: string | null;
  estado: EstadoLabor;
  motivoCancelacion: string | null;
}

export interface AsignacionLabor {
  id: number;
  laborId: number;
  usuarioId: number;
  asignadoEn: string;
}

export interface ConsumoLabor {
  id: number;
  laborId: number;
  insumoId: number;
  cantidad: number;
  fecha: string;
  anulado: boolean;
  motivoAnulacion: string | null;
  anuladoPor: number | null;
  anuladoEn: string | null;
}

export const TIPOS_LABOR = ['SIEMBRA', 'FERTILIZACION', 'FUMIGACION', 'RIEGO', 'CONTROL_MALEZAS', 'COSECHA', 'OTRA'];

const NOMBRE_LABOR: Record<string, string> = {
  SIEMBRA: 'Siembra', FERTILIZACION: 'Fertilización', FUMIGACION: 'Fumigación', RIEGO: 'Riego',
  CONTROL_MALEZAS: 'Control de malezas', COSECHA: 'Cosecha', OTRA: 'Otra labor',
};

/** Nombre legible del tipo de labor ("FERTILIZACION" → "Fertilización"). */
export const nombreLabor = (tipo: string) =>
  NOMBRE_LABOR[tipo] ?? tipo.charAt(0) + tipo.slice(1).toLowerCase().replace(/_/g, ' ');
