import { useCarga } from '../../hooks/useCarga';
import { cielo, urlPronostico, ventanasDeFumigacion, type Pronostico } from '../../features/mapa/clima';
import { mapaService } from '../../features/mapa/mapaService';

type ConActual = Pronostico & { current: { temperature_2m: number; weather_code: number } };
export interface ClimaDeHoy { lugar: string; frase: string; consejo: string }

const hora = (iso: string) => iso.slice(11, 16);

// Lee el pronóstico de la primera parcela ubicada en el mapa; sin parcelas ubicadas o sin red, no muestra nada.
async function cargar(signal: AbortSignal): Promise<ClimaDeHoy | null> {
  try {
    const mapa = await mapaService.mapa(signal);
    const p = mapa.parcelas.find((x) => x.latitud !== null && x.longitud !== null);
    if (!p) return null;
    const r = await fetch(urlPronostico(p.latitud ?? 0, p.longitud ?? 0), { signal });
    if (!r.ok) return null;
    const c = (await r.json()) as ConActual;
    const lluvia = c.daily.precipitation_sum[0] ?? 0;
    const max = Math.round(c.daily.temperature_2m_max[0]), min = Math.round(c.daily.temperature_2m_min[0]);
    const hoy = c.daily.time[0];
    const ventana = ventanasDeFumigacion(c.hourly, 24).find((v) => v.desde.startsWith(hoy));
    const consejo = ventana
      ? `Buen momento para fumigar de ${hora(ventana.desde)} a ${hora(ventana.hasta)}.`
      : lluvia >= 5 ? 'Hoy llueve: mejor no fumigar ni abonar al voleo.' : 'Hoy no hay buena ventana para fumigar (viento, calor o lluvia).';
    return {
      lugar: `${p.predio} · ${p.codigo}`,
      frase: `${Math.round(c.current.temperature_2m)} °C y ${cielo(c.current.weather_code)}`,
      consejo: `Mín ${min} °C, máx ${max} °C, lluvia ${lluvia.toFixed(1)} mm. ${consejo}`,
    };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    return null;
  }
}

export function useClimaHoy() {
  return useCarga(cargar, null, 'clima-inicio').datos;
}
