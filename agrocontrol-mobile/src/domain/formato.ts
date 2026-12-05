// Textos para el agricultor: nombres legibles, fechas como se escriben en Bolivia y medidas del lote.
// Reglas puras (sin React): se prueban con Vitest. Mismo criterio que la web (frontend/src/features/mapa/geo.ts).

export type Punto = [number, number]; // [lat, lng]

const NOMBRE_LABOR: Record<string, string> = {
  SIEMBRA: "Siembra", FERTILIZACION: "Fertilización", FUMIGACION: "Fumigación", RIEGO: "Riego",
  CONTROL_MALEZAS: "Control de malezas", COSECHA: "Cosecha", OTRA: "Otra labor",
};
const NOMBRE_ESTADO: Record<string, string> = {
  PLANIFICADA: "Planificada", ASIGNADA: "Asignada", EN_CURSO: "En curso", EJECUTADA: "Hecha", CANCELADA: "Cancelada",
  ABIERTA: "Abierta", EN_ATENCION: "En atención", RESUELTA: "Resuelta",
};

const capital = (t: string) => t.charAt(0) + t.slice(1).toLowerCase().replaceAll("_", " ");
export const nombreLabor = (tipo: string) => NOMBRE_LABOR[tipo] ?? capital(tipo);
export const nombreEstado = (estado: string) => NOMBRE_ESTADO[estado] ?? capital(estado);

/** "2026-10-05" → "05/10/2026". */
export const fechaCorta = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};

/** Días enteros entre dos fechas "aaaa-mm-dd" (positivo si `hasta` es posterior). */
export const diasEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(hasta.slice(0, 10)) - Date.parse(desde.slice(0, 10))) / 86_400_000);

/** "Atrasada · 3 días", "Para hoy", "En 2 días" o null si es lejana. */
export function cuandoToca(fechaPlan: string, hoy: string): { texto: string; atrasada: boolean } | null {
  const d = diasEntre(hoy, fechaPlan);
  if (d < 0) return { texto: `Atrasada · ${-d} ${-d === 1 ? "día" : "días"}`, atrasada: true };
  if (d === 0) return { texto: "Para hoy", atrasada: false };
  if (d <= 7) return { texto: d === 1 ? "Mañana" : `En ${d} días`, atrasada: false };
  return null;
}

const miles = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** "400.000 m² · 40,00 ha". */
export const superficieTexto = (ha: number) => `${miles(ha * 10_000)} m² · ${ha.toFixed(2).replace(".", ",")} ha`;
export const metrosTexto = (m: number) => `${miles(m)} m`;

/** Área en hectáreas (misma fórmula que el backend). */
export function hectareas(p: readonly Punto[]): number {
  if (p.length < 3) return 0;
  const r = 6378137, rad = Math.PI / 180;
  let suma = 0;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    suma += (b[1] - a[1]) * rad * (2 + Math.sin(a[0] * rad) + Math.sin(b[0] * rad));
  });
  return Math.abs((suma * r * r) / 2) / 10_000;
}

/** Metros entre dos puntos (haversine). */
export function distanciaM(a: Punto, b: Punto): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}

/** Metros alrededor del lote (alambrado, cortinas de árboles). */
export const perimetroM = (p: readonly Punto[]) => (p.length < 2 ? 0 : p.reduce((t, a, i) => t + distanciaM(a, p[(i + 1) % p.length]), 0));

const giro = (o: Punto, a: Punto, b: Punto) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const cortan = (a: Punto, b: Punto, c: Punto, d: Punto) => {
  const d1 = giro(c, d, a), d2 = giro(c, d, b), d3 = giro(a, b, c), d4 = giro(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
};

/** True si dos lados no vecinos se cortan (contorno en "moño"): el backend lo rechaza. */
export function seCruza(p: readonly Punto[]): boolean {
  const n = p.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (cortan(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n])) return true;
    }
  }
  return false;
}

/**
 * Al caminar el borde con GPS: agrega el punto solo si se avanzó lo suficiente y la lectura es precisa,
 * para que el contorno no se llene de puntos temblorosos estando parado.
 */
export function agregarPorGps(p: readonly Punto[], nuevo: Punto, precisionM: number | null, minimoM = 5): Punto[] | null {
  if (precisionM !== null && precisionM > 25) return null;
  const ultimo = p[p.length - 1];
  if (ultimo && distanciaM(ultimo, nuevo) < minimoM) return null;
  return [...p, nuevo];
}

/** Fecha de hoy en la hora del teléfono, "aaaa-mm-dd". */
export const hoyLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
