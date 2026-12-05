export interface Pronostico {
  hourly: { time: string[]; temperature_2m: number[]; relative_humidity_2m: number[]; precipitation_probability: number[]; precipitation: number[]; wind_speed_10m: number[]; wind_gusts_10m: number[] };
  daily: { time: string[]; precipitation_sum: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] };
}

// Reglas de buena práctica para pulverizar (gota fina y deriva): viento 3–15 km/h, ráfagas < 25,
// sin lluvia en las próximas 2 h, temperatura ≤ 30 °C y humedad ≥ 50 %.
export function ventanasDeFumigacion(h: Pronostico['hourly'], horas = 48) {
  const buena = (i: number) => h.wind_speed_10m[i] >= 3 && h.wind_speed_10m[i] <= 15 && h.wind_gusts_10m[i] < 25
    && h.temperature_2m[i] <= 30 && h.relative_humidity_2m[i] >= 50
    && [0, 1, 2].every((k) => (h.precipitation_probability[i + k] ?? 0) < 30 && (h.precipitation[i + k] ?? 0) < 0.2);
  // El pronóstico viene en hora local (America/La_Paz)
  const ahora = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 13);
  const inicio = Math.max(0, h.time.findIndex((t) => t.slice(0, 13) >= ahora));
  const ventanas: { desde: string; hasta: string; horas: number }[] = [];
  for (let i = inicio; i < Math.min(h.time.length, inicio + horas); i++) {
    if (!buena(i)) continue;
    const ultima = ventanas[ventanas.length - 1];
    if (ultima && ultima.hasta === h.time[i - 1]) { ultima.hasta = h.time[i]; ultima.horas++; }
    else ventanas.push({ desde: h.time[i], hasta: h.time[i], horas: 1 });
  }
  return ventanas.filter((v) => v.horas >= 2);
}


export const urlPronostico = (lat: number, lon: number) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}`
  + '&current=temperature_2m,weather_code'
  + '&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m,wind_gusts_10m'
  + '&daily=precipitation_sum,temperature_2m_max,temperature_2m_min&timezone=America%2FLa_Paz&forecast_days=7&wind_speed_unit=kmh';

// Códigos WMO que devuelve Open-Meteo, en palabras de campo.
export function cielo(codigo: number): string {
  if (codigo === 0) return 'despejado';
  if (codigo <= 2) return 'parcialmente nublado';
  if (codigo === 3) return 'nublado';
  if (codigo <= 48) return 'con niebla';
  if (codigo <= 57) return 'con llovizna';
  if (codigo <= 67) return 'con lluvia';
  if (codigo <= 77) return 'con nieve';
  if (codigo <= 82) return 'con chaparrones';
  return 'con tormenta';
}
