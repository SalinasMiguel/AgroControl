import { useSyncExternalStore } from 'react';

// Cómo prefiere moverse cada persona por la app; queda en este dispositivo.
export type ModoNav = 'iconos' | 'lateral' | 'rueda' | 'tarjetas';
export const MODOS: Record<ModoNav, { nombre: string; descripcion: string }> = {
  iconos: { nombre: 'Íconos', descripcion: 'Barra angosta: cada grupo se abre al pasar el mouse' },
  lateral: { nombre: 'Lista completa', descripcion: 'Todo a la izquierda, agrupado por colores' },
  rueda: { nombre: 'Rueda', descripcion: 'Un botón redondo abre las secciones en círculo' },
  tarjetas: { nombre: 'Tarjetas', descripcion: 'Secciones como tarjetas que se deslizan arriba' },
};

// v2: al llegar el modo "iconos" pasa a ser el de siempre; se respeta rueda o tarjetas si ya los eligió.
const CLAVE = 'agrocontrol.navegacion.v2';
const ANTERIOR = 'agrocontrol.navegacion';
const VALIDOS: ModoNav[] = ['iconos', 'lateral', 'rueda', 'tarjetas'];
const oyentes = new Set<() => void>();
let actual: ModoNav = (() => {
  try {
    const v = localStorage.getItem(CLAVE) as ModoNav | null;
    if (v && VALIDOS.includes(v)) return v;
    const viejo = localStorage.getItem(ANTERIOR);
    return viejo === 'rueda' || viejo === 'tarjetas' ? viejo : 'iconos';
  } catch {
    return 'iconos';
  }
})();

export function elegirModo(modo: ModoNav) {
  actual = modo;
  try { localStorage.setItem(CLAVE, modo); } catch { /* solo esta sesión */ }
  oyentes.forEach((o) => o());
}

export function useModoNav(): ModoNav {
  return useSyncExternalStore((o) => { oyentes.add(o); return () => { oyentes.delete(o); }; }, () => actual);
}
