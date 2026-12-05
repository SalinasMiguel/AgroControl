// Apariencia: claro por defecto (el oscuro solo si la persona lo elige) y un tono a gusto. Queda en este navegador.
export type Tema = 'claro' | 'auto' | 'oscuro';
const CLAVE = 'agrocontrol.tema';
const CLAVE_TONO = 'agrocontrol.tono';

const leer = (clave: string) => { try { return localStorage.getItem(clave); } catch { return null; } };
const escribir = (clave: string, valor: string) => { try { localStorage.setItem(clave, valor); } catch { /* solo esta sesión */ } };

// El valor viejo "sistema" se guardaba solo, sin que nadie lo eligiera: cuenta como claro.
export function temaGuardado(): Tema {
  const t = leer(CLAVE);
  return t === 'auto' || t === 'oscuro' ? t : 'claro';
}

export function aplicarTema(tema: Tema) {
  const raiz = document.documentElement;
  if (tema === 'auto') raiz.removeAttribute('data-theme');
  else raiz.setAttribute('data-theme', tema === 'oscuro' ? 'dark' : 'light');
  escribir(CLAVE, tema);
}

/** Tono de 0 a 360 (rueda de color) o null para los colores de AgroControl. */
export function tonoGuardado(): number | null {
  const texto = leer(CLAVE_TONO);
  const n = Number(texto);
  return texto && Number.isFinite(n) && n >= 0 && n <= 360 ? n : null;
}

export function aplicarTono(tono: number | null) {
  const raiz = document.documentElement;
  if (tono === null) {
    raiz.removeAttribute('data-tono');
    raiz.style.removeProperty('--tono');
  } else {
    raiz.setAttribute('data-tono', '');
    raiz.style.setProperty('--tono', String(tono));
  }
  escribir(CLAVE_TONO, tono === null ? '' : String(tono));
}
