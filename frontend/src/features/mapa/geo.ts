export type Punto = [number, number]; // [lat, lng]

/** Primer polígono de un KML (Google Earth, Avenza, GPS): coordenadas "lng,lat[,alt]". */
export function poligonoDeKml(texto: string): Punto[] | null {
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  const nodo = doc.querySelector('Polygon coordinates') ?? doc.querySelector('LinearRing coordinates') ?? doc.querySelector('coordinates');
  if (!nodo?.textContent) return null;
  const puntos = nodo.textContent.trim().split(/\s+/).map((par) => par.split(',').map(Number))
    .filter((p) => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    .map(([lng, lat]) => [lat, lng] as Punto);
  if (puntos.length > 1 && puntos[0][0] === puntos[puntos.length - 1][0] && puntos[0][1] === puntos[puntos.length - 1][1]) puntos.pop();
  return puntos.length >= 3 ? puntos : null;
}

/** Área en hectáreas (misma fórmula que el backend). */
export function hectareas(puntos: Punto[]): number {
  const r = 6378137;
  let suma = 0;
  puntos.forEach((a, i) => {
    const b = puntos[(i + 1) % puntos.length];
    const rad = Math.PI / 180;
    suma += (b[1] - a[1]) * rad * (2 + Math.sin(a[0] * rad) + Math.sin(b[0] * rad));
  });
  return Math.abs((suma * r * r) / 2) / 10000;
}

export const COLOR_CULTIVO: Record<string, string> = {
  Soya: '#2f855a', Maíz: '#d69e2e', Sorgo: '#c05621', Trigo: '#b7791f', Girasol: '#ecc94b', Chía: '#4a5568', Arroz: '#38a169', Frijol: '#975a16',
};

/** "400.000 m² · 40,00 ha": la superficie en las dos unidades que usa el agricultor. */
export function superficieTexto(ha: number): string {
  const m2 = Math.round(ha * 10000).toLocaleString('es-BO');
  return `${m2} m² · ${ha.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha`;
}

/** Inserta un punto después del índice dado (para agregar vértices en el medio de un lado). */
export const insertarPunto = (puntos: Punto[], despuesDe: number, punto: Punto): Punto[] =>
  [...puntos.slice(0, despuesDe + 1), punto, ...puntos.slice(despuesDe + 1)];

const giro = (o: Punto, a: Punto, b: Punto) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const cortan = (a: Punto, b: Punto, c: Punto, d: Punto) => {
  const d1 = giro(c, d, a), d2 = giro(c, d, b), d3 = giro(a, b, c), d4 = giro(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
};

/** True si dos lados no vecinos se cortan (contorno en "moño"): el área saldría mal. Igual que el backend. */
export function seCruza(p: Punto[]): boolean {
  const n = p.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (cortan(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n])) return true;
    }
  }
  return false;
}

/** Metros alrededor del lote (para alambrado o cortinas de árboles). */
export function perimetroM(p: Punto[]): number {
  if (p.length < 2) return 0;
  const rad = Math.PI / 180, r = 6371008.8;
  return p.reduce((total, a, i) => {
    const b = p[(i + 1) % p.length];
    const h = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
    return total + 2 * r * Math.asin(Math.sqrt(h));
  }, 0);
}

function adentro(pt: Punto, p: Punto[]): boolean {
  let dentro = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][0] > pt[0]) !== (p[j][0] > pt[0]) && pt[1] < ((p[j][1] - p[i][1]) * (pt[0] - p[i][0])) / (p[j][0] - p[i][0]) + p[i][1]) dentro = !dentro;
  }
  return dentro;
}

/** Hectáreas aproximadas que dos lotes comparten (muestreo en grilla de 80×80 sobre la zona común). */
export function solapeHa(a: Punto[], b: Punto[]): number {
  const caja = (p: Punto[]) => [Math.min(...p.map((x) => x[0])), Math.max(...p.map((x) => x[0])), Math.min(...p.map((x) => x[1])), Math.max(...p.map((x) => x[1]))];
  const [a0, a1, a2, a3] = caja(a), [b0, b1, b2, b3] = caja(b);
  const lat0 = Math.max(a0, b0), lat1 = Math.min(a1, b1), lng0 = Math.max(a2, b2), lng1 = Math.min(a3, b3);
  if (lat0 >= lat1 || lng0 >= lng1) return 0;
  const n = 80;
  let dentro = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const pt: Punto = [lat0 + ((i + 0.5) / n) * (lat1 - lat0), lng0 + ((j + 0.5) / n) * (lng1 - lng0)];
      if (adentro(pt, a) && adentro(pt, b)) dentro++;
    }
  }
  return (dentro / (n * n)) * hectareas([[lat0, lng0], [lat0, lng1], [lat1, lng1], [lat1, lng0]]);
}

export const metrosTexto = (m: number) => `${Math.round(m).toLocaleString('es-BO')} m`;

const escXml = (t: string) => t.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c] as string);

/** KML (Google Earth, Avenza, GPS) con un polígono por lote: coordenadas "lng,lat,0" y el anillo cerrado. */
export function kmlDe(lotes: { nombre: string; detalle?: string; contorno: Punto[] }[]): string {
  const marcas = lotes.filter((l) => l.contorno.length >= 3).map((l) => {
    const anillo = [...l.contorno, l.contorno[0]].map(([lat, lng]) => `${lng},${lat},0`).join(' ');
    return `  <Placemark><name>${escXml(l.nombre)}</name>${l.detalle ? `<description>${escXml(l.detalle)}</description>` : ''}`
      + `<Polygon><outerBoundaryIs><LinearRing><coordinates>${anillo}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>AgroControl</name>\n${marcas.join('\n')}\n</Document></kml>\n`;
}
