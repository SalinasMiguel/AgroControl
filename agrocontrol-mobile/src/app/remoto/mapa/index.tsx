import * as Location from "expo-location";
import { useRouter, type Href } from "expo-router";
import { CloudDownload, Footprints, Hand, MapPin, Pause, Pencil, Play, Save, TriangleAlert, Undo2, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { Aviso, Boton, EstadoConsulta, Pantalla, estilos } from "../../../components/ui";
import { agregarPorGps, hectareas, metrosTexto, perimetroM, seCruza, superficieTexto, type Punto } from "../../../domain/formato";
import { puedeDelinear, puedeVer } from "../../../domain/gestion";
import { useConexion } from "../../../hooks/useConexion";
import { useConsulta } from "../../../hooks/useConsulta";
import { gestionApi } from "../../../infra/http/gestionApi";
import { registrarError } from "../../../infra/log/registro";
import { paginaMapa } from "../../../infra/mapa/paginaMapa";
import { guardarMapa, leerMapa } from "../../../offline/mapaGuardado";
import { useAuth } from "../../../state/AuthContext";
import { preferencias } from "../../../state/preferencias";
import { FUENTE, PALETTE } from "../../../theme/palette";

// Con señal guarda el mapa para el campo; sin señal muestra el último guardado (y su fecha).
const consultar = async () => {
  try {
    const mapa = await gestionApi.mapa();
    void guardarMapa(mapa);
    return { mapa, guardadoEl: null as string | null };
  } catch (e) {
    const guardado = await leerMapa();
    if (!guardado) throw e;
    return { mapa: guardado.mapa, guardadoEl: guardado.fecha };
  }
};

// Lote que contiene el punto (o el más cercano a su centro): el problema se reporta en esa parcela.
const loteDe = (p: Punto, parcelas: readonly { id: number; latitud: number | null; longitud: number | null; contorno: Punto[] | null }[]) => {
  const adentro = (c: Punto[]) => {
    let d = false;
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
      if ((c[i][0] > p[0]) !== (c[j][0] > p[0]) && p[1] < ((c[j][1] - c[i][1]) * (p[0] - c[i][0])) / (c[j][0] - c[i][0]) + c[i][1]) d = !d;
    }
    return d;
  };
  const conBorde = parcelas.find((x) => x.contorno && adentro(x.contorno));
  if (conBorde) return conBorde.id;
  const ubicadas = parcelas.filter((x) => x.latitud !== null && x.longitud !== null);
  ubicadas.sort((a, b) => Math.hypot(a.latitud! - p[0], a.longitud! - p[1]) - Math.hypot(b.latitud! - p[0], b.longitud! - p[1]));
  return ubicadas[0]?.id ?? null;
};

type Edicion = { id: number; nombre: string; modo: "dedo" | "gps"; pasos: Punto[][]; caminando: boolean };

// Lo que llega de la página es texto: se valida antes de usarlo.
const esPuntos = (p: unknown): p is Punto[] =>
  Array.isArray(p) && p.length <= 5000 && p.every((x) => Array.isArray(x) && x.length === 2 && x.every((n) => typeof n === "number" && Number.isFinite(n)));

export default function MapaPantalla() {
  const router = useRouter();
  const { sesion } = useAuth();
  const conectado = useConexion();
  const consulta = useConsulta(consultar);
  const { cargando, error, recargar } = consulta;
  const datos = consulta.datos?.mapa ?? null;
  // Sin señal (o mirando el mapa guardado) solo se mira: reportar y delinear necesitan el servidor
  const enLinea = conectado !== false && !consulta.datos?.guardadoEl;
  const reporta = enLinea && puedeVer(sesion?.rol, "incidencias");
  const puede = enLinea && puedeDelinear(sesion?.rol);
  const html = useMemo(() => (datos ? paginaMapa(datos) : ""), [datos]);
  const [marcando, setMarcando] = useState(false);
  const [precarga, setPrecarga] = useState<{ hechos: number; total: number } | null>(null);
  // WebView<object>: con el genérico por defecto (undefined) los tipos de react-native-webview vuelven las props "never"
  const web = useRef<WebView<object>>(null);
  const reloj = useRef<Location.LocationSubscription | null>(null);
  const [elegida, setElegida] = useState<number | null>(null);
  const [ed, setEd] = useState<Edicion | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; tipo?: "error" } | null>(null);
  const [guardando, setGuardando] = useState(false);

  const llamar = (js: string) => web.current?.injectJavaScript(`${js};true;`);
  const puntos = ed ? ed.pasos[ed.pasos.length - 1] : [];

  // El GPS se apaga al salir de la pantalla o al terminar de delinear
  const pararGps = () => { reloj.current?.remove(); reloj.current = null; };
  useEffect(() => pararGps, []);
  // Mientras se delinea o se marca un problema, el botón de la rueda taparía el panel
  useEffect(() => { preferencias.ocultarRueda(ed !== null || marcando); }, [ed, marcando]);
  useEffect(() => () => preferencias.ocultarRueda(false), []);

  const empezar = (id: number, nombre: string, contorno: Punto[] | null) => {
    setAviso(null);
    setEd({ id, nombre, modo: "dedo", pasos: [contorno ?? []], caminando: false });
    llamar(`editar(${JSON.stringify(contorno ?? [])}, true)`);
  };
  const cambiarForma = (p: Punto[], avisarPagina: boolean) => {
    setEd((e) => (e ? { ...e, pasos: [...e.pasos, p] } : e));
    if (avisarPagina) llamar(`ponerForma(${JSON.stringify(p)})`);
  };
  const deshacer = () => {
    if (!ed || ed.pasos.length <= 1) return;
    const pasos = ed.pasos.slice(0, -1);
    setEd({ ...ed, pasos });
    llamar(`ponerForma(${JSON.stringify(pasos[pasos.length - 1])})`);
  };
  const salir = () => { pararGps(); setEd(null); llamar("terminar()"); };

  const modoDedo = () => {
    if (!ed) return;
    pararGps();
    setEd({ ...ed, modo: "dedo", caminando: false });
    llamar(`editar(${JSON.stringify(puntos)}, true)`);
  };
  const caminar = async () => {
    if (!ed) return;
    if (ed.caminando) { pararGps(); setEd({ ...ed, caminando: false }); return; }
    const permiso = await Location.requestForegroundPermissionsAsync();
    if (!permiso.granted) {
      setAviso({ tipo: "error", texto: "Sin permiso de ubicación no se puede marcar el borde caminando. Actívelo en Ajustes → Aplicaciones → AgroControl." });
      return;
    }
    // Al empezar a caminar se marca un borde nuevo desde cero (Deshacer vuelve al anterior); al seguir tras una pausa, continúa.
    const desdeCero = ed.modo !== "gps";
    const base = desdeCero ? [] : puntos;
    setEd({ ...ed, modo: "gps", caminando: true, pasos: desdeCero ? [...ed.pasos, []] : ed.pasos });
    llamar(`editar(${JSON.stringify(base)}, false)`);
    try {
      reloj.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 3, timeInterval: 2000 },
        (pos) => {
          const nuevo: Punto = [pos.coords.latitude, pos.coords.longitude];
          llamar(`yo(${nuevo[0]}, ${nuevo[1]}, ${pos.coords.accuracy ?? 10})`);
          setEd((e) => {
            if (!e || !e.caminando) return e;
            const actual = e.pasos[e.pasos.length - 1];
            const siguiente = agregarPorGps(actual, nuevo, pos.coords.accuracy ?? null);
            if (!siguiente) return e;
            llamar(`ponerForma(${JSON.stringify(siguiente)})`);
            return { ...e, pasos: [...e.pasos, siguiente] };
          });
        },
      );
    } catch (e) {
      registrarError("seguir el GPS al delinear", e);
      setAviso({ tipo: "error", texto: "No se pudo leer el GPS. Revise que la ubicación del teléfono esté encendida." });
      setEd((x) => (x ? { ...x, caminando: false } : x));
    }
  };

  const guardar = async () => {
    if (!ed) return;
    setGuardando(true);
    try {
      await gestionApi.ubicar(ed.id, puntos);
      const texto = `Borde de ${ed.nombre} guardado: ${superficieTexto(hectareas(puntos))}.`;
      salir();
      setElegida(null);
      recargar();
      setAviso({ texto });
    } catch (e) {
      setAviso({ tipo: "error", texto: e instanceof Error ? e.message : "No se pudo guardar el borde." });
    } finally {
      setGuardando(false);
    }
  };

  const alMensaje = (e: WebViewMessageEvent) => {
    let m: { t?: unknown; id?: unknown; p?: unknown; hechos?: unknown; total?: unknown };
    try { m = JSON.parse(e.nativeEvent.data) as typeof m; } catch { return; }
    if (m.t === "tocar") { setElegida(typeof m.id === "number" ? m.id : null); setAviso(null); }
    if (m.t === "forma" && esPuntos(m.p)) cambiarForma(m.p, true);
    if (m.t === "punto" && esPuntos([m.p]) && datos) {
      const p = m.p as unknown as Punto;
      setMarcando(false);
      llamar("marcar(false)");
      const parcela = loteDe(p, datos.parcelas);
      router.push({ pathname: "/remoto/incidencias/nueva", params: { lat: String(p[0]), lng: String(p[1]), ...(parcela ? { parcelaId: String(parcela) } : {}) } });
    }
    if (m.t === "precarga" && typeof m.hechos === "number" && typeof m.total === "number") setPrecarga({ hechos: m.hechos, total: m.total });
  };

  if (!datos) return <Pantalla><EstadoConsulta cargando={cargando} error={error} alReintentar={recargar} /></Pantalla>;
  const parcela = datos.parcelas.find((p) => p.id === elegida) ?? null;
  const sinUbicar = datos.parcelas.filter((p) => p.latitud === null);
  const cruzado = puntos.length >= 4 && seCruza(puntos);
  const ha = hectareas(puntos);

  return (
    <View style={estilos.flex}>
      <WebView
        ref={web}
        style={estilos.flex}
        originWhitelist={["about:blank"]}
        source={{ html }}
        onMessage={alMensaje}
        // Sin señal usa las imágenes guardadas aunque estén vencidas; con señal, las normales
        cacheEnabled
        cacheMode={conectado === false ? "LOAD_CACHE_ELSE_NETWORK" : "LOAD_DEFAULT"}
        // Los enlaces (créditos del mapa) se abren en el navegador, nunca dentro de la app
        onShouldStartLoadWithRequest={(r) => {
          if (r.url.startsWith("https://")) void Linking.openURL(r.url);
          return r.url.startsWith("about:");
        }}
      />

      <View style={[s.panel, { paddingBottom: ed || marcando ? 16 : 108 }]}>
        {aviso && <Aviso tipo={aviso.tipo} texto={aviso.texto} />}
        {consulta.datos?.guardadoEl && !ed && (
          <Aviso texto={`Sin señal: lotes guardados el ${new Date(consulta.datos.guardadoEl).toLocaleDateString("es-BO")}. Los cambios necesitan conexión.`} />
        )}

        {marcando ? (
          <>
            <Text style={s.grande}>Toque en el mapa dónde está el problema</Text>
            <Text style={s.ayuda}>Acerque el mapa con dos dedos para marcar el lugar exacto. Luego describe el problema y le saca foto.</Text>
            <Boton tipo="borde" icono={X} texto="Cancelar" alPulsar={() => { setMarcando(false); llamar("marcar(false)"); }} />
          </>
        ) : ed ? (
          <>
            <Text style={s.sobre}>Delineando {ed.nombre}</Text>
            <Text style={s.grande} accessibilityLiveRegion="polite">{puntos.length >= 3 ? superficieTexto(ha) : "Marque al menos 3 esquinas"}</Text>
            <Text style={s.detalle}>{puntos.length} puntos{puntos.length >= 3 ? ` · perímetro ${metrosTexto(perimetroM(puntos))}` : ""}</Text>
            <Text style={s.ayuda}>
              {ed.modo === "dedo"
                ? puntos.length < 3 ? "Toque en el mapa cada esquina del lote, en orden." : "Arrastre los puntos blancos para seguir el borde. Los chicos agregan una esquina; dos toques quitan una."
                : ed.caminando ? "Camine por el borde del lote: se marca un punto cada pocos metros. Pause si se detiene." : "Caminata en pausa. Toque Seguir cuando vuelva a caminar."}
            </Text>
            {cruzado && <Aviso tipo="error" texto="El borde se cruza consigo mismo: mueva o quite la esquina que cruza, o toque Deshacer." />}
            <View style={[s.fila, { flexWrap: "wrap" }]}>
              <Chip icono={Hand} texto="Con el dedo" activa={ed.modo === "dedo"} alPulsar={modoDedo} />
              <Chip icono={ed.caminando ? Pause : ed.modo === "gps" ? Play : Footprints} texto={ed.caminando ? "Pausar" : ed.modo === "gps" ? "Seguir" : "Caminando (GPS)"} activa={ed.modo === "gps"} alPulsar={() => void caminar()} />
              <Chip icono={Undo2} texto="Deshacer" apagada={ed.pasos.length <= 1} alPulsar={deshacer} />
            </View>
            <View style={s.fila}>
              <View style={estilos.flex}><Boton tipo="borde" icono={X} texto="Cancelar" alPulsar={salir} /></View>
              <View style={estilos.flex}><Boton icono={Save} texto="Guardar" apagado={puntos.length < 3 || cruzado} ocupado={guardando} alPulsar={() => void guardar()} /></View>
            </View>
          </>
        ) : parcela ? (
          <>
            <Text style={s.sobre}>{parcela.predio}</Text>
            <Text style={s.grande}>{parcela.codigo} · {parcela.cultivo ?? "sin cultivo"}</Text>
            <Text style={s.detalle}>
              {parcela.contorno ? `${superficieTexto(hectareas(parcela.contorno))} · perímetro ${metrosTexto(perimetroM(parcela.contorno))}` : parcela.areaHa ? `${parcela.areaHa} ha (sin borde dibujado)` : "Sin borde dibujado"}
            </Text>
            {reporta && <Boton tipo="borde" icono={TriangleAlert} texto="Reportar un problema aquí" alPulsar={() => { setMarcando(true); llamar("marcar(true)"); }} />}
            <View style={s.fila}>
              <View style={estilos.flex}><Boton tipo="borde" texto="Ver ficha" alPulsar={() => router.push(`/remoto/parcelas/${parcela.id}` as Href)} /></View>
              {puede && <View style={estilos.flex}><Boton icono={Pencil} texto={parcela.contorno ? "Ajustar borde" : "Delinear"} alPulsar={() => empezar(parcela.id, `${parcela.predio} · ${parcela.codigo}`, parcela.contorno)} /></View>}
            </View>
          </>
        ) : (
          <>
            <Text style={s.ayuda}>Toque un lote para ver sus metros cuadrados y su perímetro.</Text>
            <View style={[s.fila, { flexWrap: "wrap" }]}>
              {reporta && <Chip icono={TriangleAlert} texto="Reportar un problema" alPulsar={() => { setMarcando(true); llamar("marcar(true)"); }} />}
              {conectado !== false && (
                <Chip icono={CloudDownload}
                  texto={precarga ? (precarga.hechos < precarga.total ? `Guardando mapa ${Math.round((precarga.hechos / Math.max(1, precarga.total)) * 100)} %` : "Mapa guardado para usar sin señal") : "Guardar mapa sin señal"}
                  apagada={precarga !== null && precarga.hechos < precarga.total}
                  alPulsar={() => { setPrecarga({ hechos: 0, total: 1 }); llamar("precargar()"); }} />
              )}
            </View>
            {sinUbicar.length > 0 && (
              <>
                <Text style={s.sobre}>{sinUbicar.length} lote(s) sin delinear{puede ? ": toque uno para dibujarlo" : ""}</Text>
                {puede && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.fila}>
                    {sinUbicar.map((p) => <Chip key={p.id} icono={MapPin} texto={`${p.predio} · ${p.codigo}`} alPulsar={() => empezar(p.id, `${p.predio} · ${p.codigo}`, null)} />)}
                  </ScrollView>
                )}
              </>
            )}
          </>
        )}
      </View>
    </View>
  );
}

function Chip({ icono: Icono, texto, activa = false, apagada = false, alPulsar }: { icono: typeof Hand; texto: string; activa?: boolean; apagada?: boolean; alPulsar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={texto} accessibilityState={{ selected: activa, disabled: apagada }} disabled={apagada} onPress={alPulsar}
      style={({ pressed }) => [s.chip, activa && s.chipActiva, apagada && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
      <Icono size={18} color={activa ? PALETTE.superficie : PALETTE.acento} />
      <Text style={[s.chipTexto, activa && { color: PALETTE.superficie }]}>{texto}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  panel: {
    position: "absolute", left: 0, right: 0, bottom: 0, gap: 8, paddingHorizontal: 16, paddingTop: 14,
    backgroundColor: PALETTE.superficie, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 12, elevation: 12,
  },
  sobre: { fontFamily: FUENTE.fuerte, fontSize: 13, color: PALETTE.textoSuave, textTransform: "uppercase", letterSpacing: 0.6 },
  grande: { fontFamily: FUENTE.titulo, fontSize: 22, color: PALETTE.texto },
  detalle: { fontFamily: FUENTE.texto, fontSize: 15, color: PALETTE.textoSuave },
  ayuda: { fontFamily: FUENTE.texto, fontSize: 15, color: PALETTE.texto },
  fila: { flexDirection: "row", gap: 8, alignItems: "center" },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, minHeight: 44, borderRadius: 999, borderWidth: 1.5, borderColor: PALETTE.acento, backgroundColor: PALETTE.superficie },
  chipActiva: { backgroundColor: PALETTE.acento },
  chipTexto: { fontFamily: FUENTE.fuerte, fontSize: 14, color: PALETTE.acento },
});
