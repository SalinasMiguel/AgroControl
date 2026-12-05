import type { Campana } from '../../features/campanas/models/Campana';

export type Estado = 'atrasada' | 'creciendo' | 'planificada' | 'cosechada' | 'libre';
export const NOMBRE: Record<Estado, string> = {
  creciendo: 'En campo', planificada: 'Por sembrar', atrasada: 'Siembra atrasada', cosechada: 'Cosechada', libre: 'Libre',
};

export function estadoDe(campanas: Campana[], hoy: string): { estado: Estado; campana?: Campana } {
  const abierta = campanas.find((c) => c.estado === 'EN_CURSO') ?? campanas.find((c) => c.estado === 'PLANIFICADA');
  if (abierta) return { estado: abierta.estado === 'EN_CURSO' ? 'creciendo' : abierta.fechaInicio < hoy ? 'atrasada' : 'planificada', campana: abierta };
  const ultima = campanas.filter((c) => c.estado === 'FINALIZADA').sort((a, b) => (b.fechaFin ?? '').localeCompare(a.fechaFin ?? ''))[0];
  return ultima ? { estado: 'cosechada', campana: ultima } : { estado: 'libre' };
}
