const CLAVE = 'agrocontrol.presentacionVista';

export const presentacionVista = () => { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } };
export const marcarVista = () => { try { localStorage.setItem(CLAVE, '1'); } catch { /* volverá a salir la próxima vez */ } };
export const abrirPresentacion = () => window.dispatchEvent(new Event('agrocontrol:presentacion'));
