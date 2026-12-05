import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import PageHeading from '../../components/common/PageHeading';
import Button from '../../components/ui/Button';
import { useCarga } from '../../hooks/useCarga';
import { useAuth } from '../auth/context/useAuth';
import { COLOR_CULTIVO, hectareas, insertarPunto, kmlDe, mapaService, metrosTexto, perimetroM, poligonoDeKml, seCruza, solapeHa, superficieTexto, type Mapa, type Punto } from './mapaService';

const SANTA_CRUZ: Punto = [-17.4, -63.1];
// Los nombres los escribe el usuario: se escapan antes de ponerlos en el HTML del popup
const esc = (t: string | null) => (t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Parcelas sobre imagen satelital, incidencias con GPS y plagas reportadas en la zona por otras estancias.
export default function MapaPage() {
  const { puede } = useAuth();
  const editar = puede('campanas.gestionar');
  const { datos, error, recargar } = useCarga((signal) => mapaService.mapa(signal), null as Mapa | null);
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const capa = useRef<L.LayerGroup | null>(null);
  const [parcelaId, setParcelaId] = useState('');
  // Historial de cambios del contorno (el último es el actual) para poder deshacer; null = no se está dibujando.
  const [pasos, setPasos] = useState<Punto[][] | null>(null);
  const puntos = pasos ? pasos[pasos.length - 1] : null;
  const empezarCon = (p: Punto[] | null) => setPasos(p ? [p] : null);
  const deshacer = () => setPasos((prev) => (prev && prev.length > 1 ? prev.slice(0, -1) : prev));
  const [actualizarArea, setActualizarArea] = useState(true);
  const [aviso, setAviso] = useState('');
  // nuevo: cada clic en el mapa agrega una esquina. ajustar: se arrastran los puntos de un contorno existente.
  const [modo, setModo] = useState<'nuevo' | 'ajustar'>('nuevo');
  const [vivo, setVivo] = useState<Punto[] | null>(null); // el contorno mientras se arrastra un punto

  // Crear el mapa una vez
  useEffect(() => {
    if (!contenedor.current || mapa.current) return;
    const m = L.map(contenedor.current, { center: SANTA_CRUZ, zoom: 9 });
    const satelite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      // En el campo boliviano Esri no tiene fotos más allá de ~17: se amplía la última en vez de quedar gris.
      maxZoom: 19, maxNativeZoom: 17, attribution: 'Imagen © Esri, Maxar, Earthstar Geographics',
    }).addTo(m);
    const calles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' });
    L.control.layers({ Satélite: satelite, Calles: calles }).addTo(m);
    capa.current = L.layerGroup().addTo(m);
    // De lejos los códigos se encimarían: solo se muestran ya acercado.
    const etiquetas = () => m.getContainer().classList.toggle('mapa--lejos', m.getZoom() < 14);
    m.on('zoomend', etiquetas);
    etiquetas();
    mapa.current = m;
    return () => { m.remove(); mapa.current = null; };
  }, []);

  // Pintar datos
  useEffect(() => {
    const m = mapa.current, g = capa.current;
    if (!m || !g || !datos) return;
    g.clearLayers();
    const limites: L.LatLngExpression[] = [];
    datos.plagasZona.forEach((z) => {
      L.circle([z.latitud, z.longitud], { radius: 5500, color: '#c53030', weight: 1, fillOpacity: 0.12 })
        .bindTooltip(`${z.tipo.toLowerCase()}: ${z.reportes} reportes de ${z.empresas} estancias en la zona (últimos 30 días)`).addTo(g);
    });
    datos.parcelas.forEach((p) => {
      const color = (p.cultivo && COLOR_CULTIVO[p.cultivo]) || '#3182ce';
      const texto = `<strong>${esc(p.predio)} · ${esc(p.codigo)}</strong><br>${p.cultivo ? esc(p.cultivo) : 'Sin campaña abierta'}${p.contorno ? `<br>${superficieTexto(hectareas(p.contorno))} · perímetro ${metrosTexto(perimetroM(p.contorno))}` : p.areaHa ? ` · ${p.areaHa} ha` : ''}<br><a href="/parcelas/${p.id}">Ver parcela</a>`;
      if (p.contorno) {
        // Halo blanco debajo y borde fino del color del cultivo: se ve el lote real a través del relleno.
        L.polygon(p.contorno, { color: '#fff', weight: 4, opacity: 0.85, fill: false, interactive: false }).addTo(g);
        L.polygon(p.contorno, { color, weight: 2, fillColor: color, fillOpacity: 0.18 })
          .bindTooltip(esc(p.codigo), { permanent: true, direction: 'center', className: 'mapa-etiqueta' })
          .bindPopup(texto).addTo(g);
        p.contorno.forEach((pt) => limites.push(pt));
      } else if (p.latitud !== null && p.longitud !== null) {
        L.circleMarker([p.latitud, p.longitud], { radius: 8, color }).bindPopup(texto).addTo(g);
        limites.push([p.latitud, p.longitud]);
      }
    });
    datos.incidencias.forEach((i) => {
      const color = i.gravedad === 'ALTA' ? '#c53030' : i.gravedad === 'MEDIA' ? '#dd6b20' : '#d69e2e';
      L.circleMarker([i.latitud, i.longitud], { radius: 6, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 })
        .bindPopup(`<strong>${i.tipo.toLowerCase()}</strong> · ${i.gravedad.toLowerCase()} · ${i.estado.toLowerCase().replace('_', ' ')}<br>${esc(i.descripcion)}${i.gpsDeFoto ? '<br><small>📍 ubicación de la foto</small>' : ''}`)
        .addTo(g);
    });
    if (limites.length > 0) m.fitBounds(L.latLngBounds(limites), { padding: [40, 40], maxZoom: 16 });
  }, [datos]);

  // Dibujo y ajuste: puntos blancos arrastrables en cada esquina, puntos chicos en el medio de cada lado
  // para agregar uno y doble clic para quitarlo. El área se recalcula mientras se arrastra.
  useEffect(() => {
    const m = mapa.current;
    if (!m || puntos === null) return;
    m.getContainer().style.cursor = modo === 'nuevo' ? 'crosshair' : '';
    m.doubleClickZoom.disable();
    const poligono = L.polygon(puntos, { color: '#f6e05e', weight: 3, dashArray: '6 4', fillOpacity: 0.15 }).addTo(m);
    const marcas = L.layerGroup().addTo(m);
    const actual = puntos.map((p) => L.latLng(p[0], p[1]));
    const icono = (clase: string, lado: number) => L.divIcon({ className: clase, iconSize: [lado, lado] });

    puntos.forEach((p, i) => {
      L.marker(p, { icon: icono('vertice', 16), draggable: true, title: 'Arrastre para mover · doble clic para quitar' })
        .on('drag', (e) => {
          actual[i] = (e.target as L.Marker).getLatLng();
          poligono.setLatLngs(actual);
          setVivo(actual.map((l) => [l.lat, l.lng] as Punto));
        })
        .on('dragend', () => { setVivo(null); setPasos((prev) => (prev ? [...prev, actual.map((l) => [l.lat, l.lng] as Punto)] : prev)); })
        .on('dblclick', (e) => {
          L.DomEvent.stop(e);
          if (puntos.length <= 3 && modo === 'ajustar') { setAviso('Un lote necesita al menos 3 esquinas.'); return; }
          setPasos((prev) => (prev ? [...prev, puntos.filter((_, j) => j !== i)] : prev));
        })
        .addTo(marcas);
    });
    if (puntos.length >= 3) {
      puntos.forEach((a, i) => {
        const b = puntos[(i + 1) % puntos.length];
        const medio: Punto = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        L.marker(medio, { icon: icono('vertice vertice--medio', 11), title: 'Clic para agregar un punto aquí' })
          .on('click', (e) => { L.DomEvent.stop(e); setPasos((prev) => (prev ? [...prev, insertarPunto(puntos, i, medio)] : prev)); })
          .addTo(marcas);
      });
    }

    const clic = (e: L.LeafletMouseEvent) => {
      if (modo === 'nuevo') setPasos((prev) => (prev ? [...prev, [...prev[prev.length - 1], [e.latlng.lat, e.latlng.lng]]] : prev));
    };
    m.on('click', clic);
    return () => {
      m.off('click', clic);
      poligono.remove();
      marcas.remove();
      m.doubleClickZoom.enable();
      m.getContainer().style.cursor = '';
    };
  }, [puntos, modo]);

  // Ctrl+Z deshace el último cambio del contorno
  const editando = pasos !== null;
  useEffect(() => {
    if (!editando) return;
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); setPasos((prev) => (prev && prev.length > 1 ? prev.slice(0, -1) : prev)); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [editando]);

  const empezar = (nuevoModo: 'nuevo' | 'ajustar') => {
    const parcela = datos?.parcelas.find((p) => String(p.id) === parcelaId);
    setModo(nuevoModo);
    if (nuevoModo === 'ajustar' && parcela?.contorno) {
      empezarCon(parcela.contorno);
      mapa.current?.fitBounds(L.latLngBounds(parcela.contorno), { padding: [40, 40] });
      setAviso('Arrastre los puntos blancos para seguir el borde real. Los chicos del medio agregan un punto; doble clic en uno lo quita.');
    } else {
      empezarCon([]);
      setAviso('Haga clic en cada esquina del lote. Después puede arrastrar los puntos para afinar el borde.');
    }
  };

  const guardar = async (contorno: Punto[]) => {
    if (!parcelaId) { setAviso('Elija primero la parcela.'); return; }
    try {
      await mapaService.ubicar(Number(parcelaId), contorno, actualizarArea);
      setAviso(`Contorno guardado: ${superficieTexto(hectareas(contorno))}.`);
      empezarCon(null);
      recargar();
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'No se pudo guardar');
    }
  };

  const importarKml = async (archivo: File | undefined) => {
    if (!archivo) return;
    const poligono = poligonoDeKml(await archivo.text());
    if (!poligono) { setAviso('El archivo no tiene un polígono.'); return; }
    setModo('ajustar');
    empezarCon(poligono);
    mapa.current?.fitBounds(L.latLngBounds(poligono), { padding: [30, 30] });
    setAviso(`KML leído: ${poligono.length} puntos, ${superficieTexto(hectareas(poligono))}. Puede arrastrar los puntos y luego guardar.`);
  };

  const seleccionada = datos?.parcelas.find((p) => String(p.id) === parcelaId);
  // KML de la parcela elegida (o de todas las ubicadas) para Google Earth, Avenza o el GPS del técnico
  const descargarKml = () => {
    const lotes = (seleccionada?.contorno ? [seleccionada] : datos?.parcelas ?? []).filter((p) => p.contorno)
      .map((p) => ({ nombre: `${p.predio} · ${p.codigo}`, detalle: `${p.cultivo ?? 'Sin cultivo'} · ${superficieTexto(hectareas(p.contorno as Punto[]))}`, contorno: p.contorno as Punto[] }));
    if (lotes.length === 0) { setAviso('No hay lotes delineados para exportar.'); return; }
    const url = URL.createObjectURL(new Blob([kmlDe(lotes)], { type: 'application/vnd.google-earth.kml+xml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = lotes.length === 1 ? `${lotes[0].nombre.replace(/[^\p{L}\p{N}-]+/gu, '_')}.kml` : 'lotes-agrocontrol.kml';
    a.click();
    URL.revokeObjectURL(url);
  };
  const forma = vivo ?? puntos;
  const superficie = forma && forma.length >= 3 ? hectareas(forma) : null;
  const cruzado = !!forma && forma.length >= 4 && seCruza(forma);
  // Otros lotes ya ubicados que este contorno pisa (más de 500 m² en común)
  const montados = useMemo(() => (!puntos || puntos.length < 3 || !datos ? [] : datos.parcelas
    .filter((p) => String(p.id) !== parcelaId && p.contorno)
    .map((p) => ({ nombre: `${p.predio} · ${p.codigo}`, ha: solapeHa(puntos, p.contorno as Punto[]) }))
    .filter((x) => x.ha > 0.05)), [puntos, datos, parcelaId]);

  return (
    <section className="feature-page">
      <PageHeading eyebrow="CAMPO" titulo="Mapa"
        descripcion="Parcelas con su cultivo, incidencias y plagas reportadas en la zona por otras estancias (sin decir quiénes)." />
      {error && <div className="state-card error">{error}</div>}
      {editar && datos && (
        <div className="mapa-herramientas">
          <label>Parcela<select value={parcelaId} onChange={(e) => setParcelaId(e.target.value)}>
            <option value="">Elija una parcela</option>
            {datos.parcelas.map((p) => <option key={p.id} value={p.id}>{p.predio} · {p.codigo}{p.contorno ? ' ✓' : ''}</option>)}
          </select></label>
          {puntos === null ? (
            <>
              <Button variant="secondary" type="button" disabled={!parcelaId} onClick={() => empezar('nuevo')}>Dibujar contorno</Button>
              {seleccionada?.contorno && <Button variant="secondary" type="button" onClick={() => empezar('ajustar')}>Ajustar contorno</Button>}
              <label className="boton-archivo">Importar KML<input type="file" accept=".kml,application/vnd.google-earth.kml+xml" onChange={(e) => importarKml(e.target.files?.[0])} disabled={!parcelaId} /></label>
            </>
          ) : (
            <>
              <span className="mapa-superficie" aria-live="polite">
                <strong>{superficie !== null ? superficieTexto(superficie) : 'Marque al menos 3 esquinas'}</strong>
                <small>{puntos.length} puntos{forma && forma.length >= 3 ? ` · perímetro ${metrosTexto(perimetroM(forma))}` : ''}</small>
              </span>
              <Button variant="secondary" type="button" onClick={deshacer} disabled={!pasos || pasos.length <= 1} title="Ctrl+Z">Deshacer</Button>
              <label className="check"><input type="checkbox" checked={actualizarArea} onChange={(e) => setActualizarArea(e.target.checked)} /> Usar esta área como superficie</label>
              <Button type="button" disabled={puntos.length < 3 || cruzado} onClick={() => guardar(puntos)}>Guardar</Button>
              <Button variant="ghost" type="button" onClick={() => { empezarCon(null); setAviso(''); }}>Cancelar</Button>
            </>
          )}
        </div>
      )}
      {aviso && <div className="form-success">{aviso}</div>}
      {puntos && cruzado && (
        <div className="state-card error" role="alert">El contorno se cruza consigo mismo y el área saldría mal. Mueva o quite la esquina que cruza (o use Deshacer).</div>
      )}
      {puntos && montados.length > 0 && (
        <div className="state-card aviso-montado" role="status">
          Este lote se monta sobre {montados.map((x) => `${x.nombre} (${superficieTexto(x.ha)})`).join(', ')}: esas hectáreas se contarían dos veces.
        </div>
      )}
      {datos && datos.parcelas.every((p) => p.latitud === null) && (
        <p className="muted">Todavía ninguna parcela tiene ubicación. {editar ? 'Elija una y dibuje su contorno o importe su KML.' : 'Pídale al jefe de campo que las ubique.'}</p>
      )}
      {datos && datos.parcelas.some((p) => p.contorno) && puntos === null && (
        <div className="exportar">
          <Button variant="secondary" size="sm" type="button" onClick={descargarKml}>
            {seleccionada?.contorno ? `Descargar KML de ${seleccionada.codigo}` : 'Descargar KML de los lotes'}
          </Button>
        </div>
      )}
      <div ref={contenedor} className="mapa" role="application" aria-label="Mapa de parcelas" />
      <p className="muted leyenda-mapa">
        {Object.entries(COLOR_CULTIVO).slice(0, 4).map(([c, color]) => <span key={c}><i style={{ background: color }} /> {c}</span>)}
        <span><i style={{ background: '#c53030' }} /> Incidencia grave</span>
        <span><i className="circulo" /> Plagas en la zona</span>
      </p>
    </section>
  );
}
