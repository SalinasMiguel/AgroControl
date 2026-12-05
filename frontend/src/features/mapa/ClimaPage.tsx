import { useMemo, useState } from 'react';
import PageHeading from '../../components/common/PageHeading';
import Barras from '../../components/ui/Barras';
import EmptyState from '../../components/ui/EmptyState';
import { useCarga } from '../../hooks/useCarga';
import { hoyISO } from '../../utils/formato';
import { mapaService, type ParcelaGeo } from './mapaService';
import { urlPronostico, ventanasDeFumigacion, type Pronostico } from './clima';

const fechaCorta = (iso: string) => new Date(iso).toLocaleString('es-BO', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '');

async function cargarClima(p: ParcelaGeo, signal: AbortSignal) {
  const url = urlPronostico(p.latitud ?? 0, p.longitud ?? 0);
  const fin = new Date(Date.now() - 2 * 86400000), ini = new Date(Date.now() - 32 * 86400000);
  const nasa = `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR&community=AG&latitude=${p.latitud}`
    + `&longitude=${p.longitud}&start=${ymd(ini)}&end=${ymd(fin)}&format=JSON`;
  const [pronostico, historia] = await Promise.all([
    fetch(url, { signal }).then((r) => { if (!r.ok) throw new Error('No se pudo leer el pronóstico'); return r.json() as Promise<Pronostico>; }),
    fetch(nasa, { signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null) as Promise<{ properties: { parameter: { PRECTOTCORR: Record<string, number> } } } | null>,
  ]);
  const lluvias = historia ? Object.entries(historia.properties.parameter.PRECTOTCORR).filter(([, v]) => v >= 0) : [];
  return { pronostico, lluvias };
}

// Surco dentro de AgroControl: lluvia de los últimos 30 días (NASA POWER), pronóstico y cuándo conviene fumigar o sembrar.
export default function ClimaPage() {
  const { datos: mapa } = useCarga((signal) => mapaService.mapa(signal), null);
  const ubicadas = useMemo(() => (mapa?.parcelas ?? []).filter((p) => p.latitud !== null), [mapa]);
  const [id, setId] = useState<number | null>(null);
  const parcela = ubicadas.find((p) => p.id === id) ?? ubicadas[0];
  const { datos: clima, loading, error } = useCarga((signal) => (parcela ? cargarClima(parcela, signal) : Promise.resolve(null)), null, parcela?.id ?? 0);

  if (mapa && ubicadas.length === 0) {
    return (
      <section className="feature-page">
        <PageHeading eyebrow="CAMPO" titulo="Clima" descripcion="Pronóstico, lluvia caída y ventanas para fumigar por parcela." />
        <EmptyState title="Ubique al menos una parcela en el Mapa para ver su clima." />
      </section>
    );
  }
  const ventanas = clima ? ventanasDeFumigacion(clima.pronostico.hourly) : [];
  const lluvia15 = clima?.lluvias.slice(-15).reduce((s, [, v]) => s + v, 0) ?? null;
  const lluvia30 = clima?.lluvias.reduce((s, [, v]) => s + v, 0) ?? null;
  const proxima = clima?.pronostico.daily.precipitation_sum.reduce((s, v) => s + v, 0) ?? null;
  const siembra = lluvia15 === null || proxima === null ? null
    : lluvia15 + proxima >= 50 ? { tono: 'ok', texto: 'Hay humedad para sembrar: buena ventana de siembra.' }
      : lluvia15 + proxima >= 25 ? { tono: 'aviso', texto: 'Humedad justa: sembrar solo si el suelo tiene humedad a la profundidad de la semilla.' }
        : { tono: 'alerta', texto: 'Suelo seco y poca lluvia a la vista: conviene esperar.' };

  return (
    <section className="feature-page">
      <PageHeading eyebrow="CAMPO" titulo="Clima" descripcion="Pronóstico (Open-Meteo), lluvia caída (NASA POWER) y cuándo conviene fumigar o sembrar." />
      <label className="filtro-parcela">Parcela
        <select value={parcela?.id ?? ''} onChange={(e) => setId(Number(e.target.value))}>
          {ubicadas.map((p) => <option key={p.id} value={p.id}>{p.predio} · {p.codigo}{p.cultivo ? ` · ${p.cultivo}` : ''}</option>)}
        </select>
      </label>
      {loading && <div className="state-card">Consultando el clima...</div>}
      {error && <div className="state-card error">{error}</div>}
      {clima && (
        <>
          <div className="stats-grid">
            <article className="stat-card"><div><span>Lluvia últimos 15 días</span><strong>{lluvia15 === null ? '—' : `${lluvia15.toFixed(0)} mm`}</strong></div></article>
            <article className="stat-card"><div><span>Lluvia últimos 30 días</span><strong>{lluvia30 === null ? '—' : `${lluvia30.toFixed(0)} mm`}</strong></div></article>
            <article className="stat-card"><div><span>Lluvia próximos 7 días</span><strong>{proxima?.toFixed(0)} mm</strong></div></article>
          </div>
          {siembra && <p className={`aviso-clima aviso-clima--${siembra.tono}`}>🌱 {siembra.texto}</p>}
          {clima.lluvias.length === 0 && <p className="muted">NASA POWER no respondió; se muestra solo el pronóstico.</p>}

          <h2 className="ficha-seccion">Ventanas para fumigar (próximas 48 h)</h2>
          {ventanas.length === 0 ? <p className="aviso-clima aviso-clima--alerta">No hay horas buenas en las próximas 48 h (viento, lluvia o calor).</p> : (
            <ul className="ventanas">
              {ventanas.map((v) => <li key={v.desde}><strong>{fechaCorta(v.desde)}</strong> → {fechaCorta(v.hasta)} · {v.horas} h</li>)}
            </ul>
          )}
          <p className="muted">Criterio: viento 3–15 km/h, ráfagas menores a 25 km/h, sin lluvia en las 2 h siguientes, hasta 30 °C y humedad de 50 % o más.</p>

          <h2 className="ficha-seccion">Lluvia de los próximos días</h2>
          <Barras nombre="Lluvia pronosticada" filas={clima.pronostico.daily.time.map((d, i) => ({
            clave: d,
            etiqueta: d === hoyISO() ? 'Hoy' : new Date(`${d}T12:00`).toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric' }),
            valor: clima.pronostico.daily.precipitation_sum[i],
            texto: `${clima.pronostico.daily.precipitation_sum[i].toFixed(1)} mm · ${Math.round(clima.pronostico.daily.temperature_2m_min[i])}–${Math.round(clima.pronostico.daily.temperature_2m_max[i])} °C`,
          }))} />
        </>
      )}
    </section>
  );
}
