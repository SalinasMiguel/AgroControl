import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CalendarDays, CloudRain, Droplets, FlaskConical, Leaf, MapPin, Printer, Share2, ShieldAlert, ShieldCheck, Sprout, SprayCan,
  Thermometer, Tractor, Wheat,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useCarga } from '../../hooks/useCarga';
import { origenService, type Aplicacion, type Contenido, type OrigenPublico } from './origenService';
import './origen.css';
import { nombreLabor } from '../labores/models/Labor';

const num = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 2 });
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fecha = (iso: string | null) => {
  if (!iso) return '—';
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MESES[m - 1]} ${a}`;
};

const ICONO_CATEGORIA = { SEMILLA: Sprout, FERTILIZANTE: FlaskConical, AGROQUIMICO: SprayCan } as Record<string, typeof Sprout>;
const NOMBRE_CATEGORIA: Record<string, string> = { SEMILLA: 'Semilla', FERTILIZANTE: 'Fertilizante', AGROQUIMICO: 'Agroquímico' };

interface Clima { lluviaMm: number; tMax: number; tMin: number; diasCalor: number; porMes: { mes: string; mm: number }[] }

/** Lluvia y temperatura del lote entre la siembra y la cosecha, con NASA POWER (abierto, sin clave). */
async function cargarClima(c: Contenido, signal: AbortSignal): Promise<Clima | null> {
  if (c.latitud === null || c.longitud === null || !c.siembra) return null;
  const fin = c.cosechaHasta ?? c.cosechaDesde;
  if (!fin) return null;
  const f = (iso: string) => iso.slice(0, 10).replace(/-/g, '');
  const url = `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR,T2M_MAX,T2M_MIN&community=AG`
    + `&latitude=${c.latitud}&longitude=${c.longitud}&start=${f(c.siembra)}&end=${f(fin)}&format=JSON`;
  const r = await fetch(url, { signal });
  if (!r.ok) return null;
  const p = (await r.json())?.properties?.parameter;
  if (!p) return null;
  const valido = (v: number) => typeof v === 'number' && v > -900;
  const lluvia = Object.entries<number>(p.PRECTOTCORR).filter(([, v]) => valido(v));
  const tmax = Object.values<number>(p.T2M_MAX).filter(valido);
  const tmin = Object.values<number>(p.T2M_MIN).filter(valido);
  if (lluvia.length === 0 || tmax.length === 0) return null;
  const meses = new Map<string, number>();
  for (const [dia, mm] of lluvia) {
    const clave = dia.slice(0, 6);
    meses.set(clave, (meses.get(clave) ?? 0) + mm);
  }
  const prom = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return {
    lluviaMm: lluvia.reduce((a, [, v]) => a + v, 0),
    tMax: prom(tmax),
    tMin: prom(tmin),
    diasCalor: tmax.filter((t) => t >= 35).length,
    porMes: [...meses.entries()].map(([k, mm]) => ({ mes: MESES[Number(k.slice(4)) - 1], mm })),
  };
}

function Mapa({ lat, lng }: { lat: number; lng: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const m = L.map(ref.current, { center: [lat, lng], zoom: 13, scrollWheelZoom: false, attributionControl: true });
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 17, attribution: 'Imagen © Esri, Maxar',
    }).addTo(m);
    // Círculo de ~1 km: la zona, no el lote exacto
    L.circle([lat, lng], { radius: 900, color: '#f0c050', weight: 2, fillColor: '#f0c050', fillOpacity: 0.18 }).addTo(m);
    return () => { m.remove(); };
  }, [lat, lng]);
  return <div ref={ref} className="op-mapa" role="img" aria-label="Zona aproximada de la parcela en imagen satelital" />;
}

function Dato({ icono: Icono, etiqueta, valor, nota }: { icono: typeof Leaf; etiqueta: string; valor: string; nota?: string }) {
  return (
    <div className="op-dato">
      <Icono size={20} aria-hidden />
      <span>{etiqueta}</span>
      <strong>{valor}</strong>
      {nota && <small>{nota}</small>}
    </div>
  );
}

function FilaAplicacion({ a }: { a: Aplicacion }) {
  const Icono = ICONO_CATEGORIA[a.categoria] ?? Leaf;
  return (
    <li className="op-aplic">
      <span className={`op-aplic__icono op-aplic__icono--${a.categoria.toLowerCase()}`}><Icono size={18} aria-hidden /></span>
      <div className="op-aplic__texto">
        <strong>{a.producto}</strong>
        <small>
          {NOMBRE_CATEGORIA[a.categoria] ?? a.categoria}
          {a.principioActivo ? ` · ${a.principioActivo}` : ''}
          {' · '}{a.dosisPorHa !== null ? `${num.format(a.dosisPorHa)} ${a.unidad}/ha` : `${num.format(a.cantidad)} ${a.unidad}`}
        </small>
        <small>{fecha(a.fecha)} · {nombreLabor(a.labor)}</small>
      </div>
      {a.categoria === 'AGROQUIMICO' && (
        <div className={`op-carencia op-carencia--${a.carenciaOk === null ? 'nd' : a.carenciaOk ? 'ok' : 'mal'}`}>
          {a.carenciaOk === null ? (
            <><b>{a.diasHastaCosecha ?? '—'} d</b><small>antes de cosecha</small></>
          ) : (
            <><b>{a.diasHastaCosecha} d</b><small>{a.carenciaOk ? 'cumple' : 'no cumple'} {a.carenciaDias} d</small></>
          )}
        </div>
      )}
    </li>
  );
}

export default function OrigenPublicoPage() {
  const token = useParams().token ?? '';
  const { datos, loading, error } = useCarga<OrigenPublico | null>((s) => origenService.publico(token, s), null, token);
  const [clima, setClima] = useState<Clima | null | 'cargando'>('cargando');

  useEffect(() => {
    if (!datos) return;
    const ctrl = new AbortController();
    cargarClima(datos.contenido, ctrl.signal).then(setClima).catch(() => setClima(null));
    return () => ctrl.abort();
  }, [datos]);

  useEffect(() => {
    document.title = datos ? `${datos.codigo} · ${datos.contenido.cultivo} · AgroControl Origen` : 'AgroControl Origen';
  }, [datos]);

  if (loading) return <main className="op op--centro"><div className="op-cargando" aria-busy="true"><Wheat size={40} aria-hidden /> Buscando el lote…</div></main>;
  if (error || !datos) {
    return (
      <main className="op op--centro">
        <div className="op-tarjeta op-error">
          <ShieldAlert size={36} aria-hidden />
          <h1>No encontramos este lote</h1>
          <p>{error || 'El código no existe o el productor lo dio de baja.'}</p>
          <p className="op-suave">Si lo escaneó de una bolsa o una guía, pida al vendedor un código nuevo.</p>
        </div>
      </main>
    );
  }

  const { contenido: c, resumen: r, verificacion: v } = datos;
  const compartir = async () => {
    const data = { title: `Origen ${datos.codigo}`, text: `${c.cultivo} trazable con AgroControl`, url: window.location.href };
    if (navigator.share) await navigator.share(data).catch(() => undefined);
    else await navigator.clipboard?.writeText(window.location.href).catch(() => undefined);
  };
  const ubicacion = [c.municipio, 'Bolivia'].filter(Boolean).join(', ');
  const linea = [
    ...(c.siembra ? [{ fecha: c.siembra, titulo: 'Siembra', icono: Sprout }] : []),
    ...c.etapas.filter((e) => e.tipo !== 'SIEMBRA' && e.tipo !== 'COSECHA')
      .map((e) => ({ fecha: e.fecha, titulo: nombreLabor(e.tipo), icono: Tractor })),
    ...(c.cosechaDesde ? [{ fecha: c.cosechaDesde, titulo: c.cosechaHasta && c.cosechaHasta !== c.cosechaDesde ? `Cosecha (hasta ${fecha(c.cosechaHasta)})` : 'Cosecha', icono: Wheat }] : []),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const ciclo = c.siembra && c.cosechaDesde
    ? Math.round((Date.parse(c.cosechaDesde) - Date.parse(c.siembra)) / 86_400_000) : null;
  const maxMes = clima && clima !== 'cargando' ? Math.max(...clima.porMes.map((m) => m.mm), 1) : 1;

  return (
    <main className="op">
      <header className="op-barra">
        <Link to="/conocer" className="op-marca"><span className="sidebar__brand-mark">S</span> AgroControl <em>Origen</em></Link>
        <div className="op-barra__acciones">
          <button type="button" onClick={compartir} aria-label="Compartir"><Share2 size={18} aria-hidden /></button>
          <button type="button" onClick={() => window.print()} aria-label="Imprimir certificado"><Printer size={18} aria-hidden /></button>
        </div>
      </header>

      <section className="op-hero">
        <div className={`op-sello${v.intacto ? '' : ' op-sello--alerta'}`}>
          {v.intacto ? <ShieldCheck size={18} aria-hidden /> : <ShieldAlert size={18} aria-hidden />}
          {v.intacto ? 'Lote verificado' : 'Datos corregidos después de emitir'}
        </div>
        <p className="op-codigo">{datos.codigo}</p>
        <h1>{c.cultivo}{c.variedad && <span> · {c.variedad}</span>}</h1>
        <p className="op-productor">
          {c.empresa ? <>Producido por <strong>{c.empresa}</strong>{c.predio ? <> en {c.predio}</> : null}{c.parcela ? <>, parcela {c.parcela}</> : null}</> : 'Productor reservado'}
        </p>
        <p className="op-lugar"><MapPin size={16} aria-hidden /> {ubicacion}</p>
        {(datos.toneladas !== null || datos.destino) && (
          <p className="op-destino">
            Este lote: {datos.toneladas !== null ? <strong>{num.format(datos.toneladas)} t</strong> : null}
            {datos.toneladas !== null && datos.destino ? ' · ' : ''}{datos.destino ? <>destino <strong>{datos.destino}</strong></> : null}
          </p>
        )}
      </section>

      <section className="op-datos" aria-label="Datos clave">
        <Dato icono={Wheat} etiqueta="Cosechado" valor={c.cosechadoT !== null ? `${num.format(c.cosechadoT)} t` : '—'}
          nota={c.areaHa !== null ? `en ${num.format(c.areaHa)} ha` : undefined} />
        <Dato icono={Leaf} etiqueta="Rendimiento" valor={c.rendimientoTHa !== null ? `${num.format(c.rendimientoTHa)} t/ha` : '—'} />
        <Dato icono={Droplets} etiqueta="Humedad" valor={c.humedadPct !== null ? `${num.format(c.humedadPct)} %` : '—'}
          nota={c.impurezasPct !== null ? `impurezas ${num.format(c.impurezasPct)} %` : undefined} />
        <Dato icono={CalendarDays} etiqueta="Ciclo" valor={ciclo !== null ? `${ciclo} días` : '—'}
          nota={c.siembra ? `${fecha(c.siembra)} → ${fecha(c.cosechaDesde)}` : undefined} />
      </section>

      <section className={`op-tarjeta op-inocuidad op-inocuidad--${r.agroquimicos === 0 ? 'ok' : r.carenciaCumplida ? 'ok' : 'mal'}`}>
        {r.carenciaCumplida ? <ShieldCheck size={34} aria-hidden /> : <ShieldAlert size={34} aria-hidden />}
        <div>
          <h2>
            {r.agroquimicos === 0 ? 'Sin agroquímicos registrados'
              : r.carenciaCumplida ? 'Período de carencia respetado' : 'Una aplicación no respetó la carencia'}
          </h2>
          <p>
            {r.agroquimicos === 0
              ? 'El productor no registró fumigaciones en este lote.'
              : <>{r.agroquimicos === 1 ? '1 aplicación de agroquímico' : `${r.agroquimicos} aplicaciones de agroquímicos`}.
                {r.diasDesdeUltimoAgroquimico !== null && <> La última fue <strong>{r.diasDesdeUltimoAgroquimico} días</strong> antes de cosechar.</>}
                {r.sinCarenciaCargada > 0 && <> {r.sinCarenciaCargada === 1 ? 'Un producto no tiene' : `${r.sinCarenciaCargada} productos no tienen`} la carencia cargada.</>}</>}
          </p>
        </div>
      </section>

      {c.latitud !== null && c.longitud !== null && (
        <section className="op-tarjeta op-sin-relleno">
          <Mapa lat={c.latitud} lng={c.longitud} />
          <p className="op-pie-mapa"><MapPin size={14} aria-hidden /> Zona aproximada (±1 km) · imagen satelital</p>
        </section>
      )}

      {clima !== null && (
        <section className="op-tarjeta">
          <h2><CloudRain size={20} aria-hidden /> Clima de la campaña</h2>
          {clima === 'cargando' ? <p className="op-suave">Consultando datos satelitales de la NASA…</p> : (
            <>
              <div className="op-clima">
                <Dato icono={CloudRain} etiqueta="Lluvia" valor={`${Math.round(clima.lluviaMm)} mm`} />
                <Dato icono={Thermometer} etiqueta="Máx. media" valor={`${clima.tMax.toFixed(1)} °C`} nota={`mín. ${clima.tMin.toFixed(1)} °C`} />
                <Dato icono={Thermometer} etiqueta="Días ≥ 35 °C" valor={String(clima.diasCalor)} />
              </div>
              <div className="op-barras" role="img" aria-label={`Lluvia por mes: ${clima.porMes.map((m) => `${m.mes} ${Math.round(m.mm)} mm`).join(', ')}`}>
                {clima.porMes.map((m) => (
                  <div key={m.mes} className="op-barra-mes">
                    <span className="op-barra-mes__valor">{Math.round(m.mm)}</span>
                    <span className="op-barra-mes__barra" style={{ height: `${Math.max(4, (m.mm / maxMes) * 100)}%` }} />
                    <span className="op-barra-mes__mes">{m.mes}</span>
                  </div>
                ))}
              </div>
              <p className="op-fuente">Fuente: NASA POWER, datos diarios en la ubicación del lote.</p>
            </>
          )}
        </section>
      )}

      {linea.length > 0 && (
        <section className="op-tarjeta">
          <h2><CalendarDays size={20} aria-hidden /> Recorrido del grano</h2>
          <ol className="op-linea">
            {linea.map((e, i) => {
              const Icono = e.icono;
              return (
                <li key={i}>
                  <span className="op-linea__punto"><Icono size={16} aria-hidden /></span>
                  <div><strong>{e.titulo}</strong><small>{fecha(e.fecha)}</small></div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {c.aplicaciones.length > 0 && (
        <section className="op-tarjeta">
          <h2><SprayCan size={20} aria-hidden /> Qué se le aplicó</h2>
          <ul className="op-aplicaciones">
            {c.aplicaciones.map((a, i) => <FilaAplicacion key={i} a={a} />)}
          </ul>
          <p className="op-fuente">Dosis por hectárea calculada con el área sembrada. Carencia: días mínimos entre la aplicación y la cosecha según la etiqueta.</p>
        </section>
      )}

      <section className="op-tarjeta op-verif">
        <h2>{v.intacto ? <ShieldCheck size={20} aria-hidden /> : <ShieldAlert size={20} aria-hidden />} Verificación</h2>
        <p>
          {v.intacto
            ? 'Lo que ve aquí es exactamente lo que el productor registró al emitir el código. Si alguien lo cambiara, esta página lo diría.'
            : 'El productor corrigió algún dato (por ejemplo una carga de cosecha) después de emitir este código. Lo que ve es lo actual.'}
        </p>
        <dl>
          <div><dt>Emitido</dt><dd>{fecha(v.emitido)}</dd></div>
          <div><dt>Consultas</dt><dd>{v.visitas}</dd></div>
          <div><dt>Huella SHA-256</dt><dd className="op-huella" title={v.huella}>{v.huella.slice(0, 16)}…{v.huella.slice(-8)}</dd></div>
        </dl>
      </section>

      <footer className="op-pie">
        <p>Trazabilidad registrada en el campo con <Link to="/conocer"><strong>AgroControl</strong></Link>, la app de gestión agrícola de Santa Cruz.</p>
        <Link to="/conocer" className="op-boton">¿Produce? Conozca AgroControl</Link>
      </footer>
    </main>
  );
}
