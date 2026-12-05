import { usePathname, useRouter, type Href } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, Vibration, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { posicionesAbanico, seccionBajo } from "../../domain/rueda";
import { useAuth } from "../../state/AuthContext";
import { preferencias, usePreferencias } from "../../state/preferencias";
import { FUENTE, PALETTE } from "../../theme/palette";
import { seccionesRueda } from "./secciones";

const R = 36; // radio del botón
const BURBUJA = 58; // diámetro de cada sección
const MARGEN_LADO = 18;
const ARRIBA_DEL_BORDE = 30; // lejos del borde de abajo, donde Android usa el gesto de "ir al inicio"

// En formularios no se muestra: el teclado la subiría encima de los campos.
const sinRueda = (ruta: string) => /\/(nuevo|nueva|editar)(\/|$)/.test(ruta);

/**
 * Rueda en abanico para usar con una mano: mantener el botón, deslizar el pulgar hasta una sección
 * (se ilumina y vibra) y soltar. Usa los eventos de toque del View (responder) en vez de PanResponder.
 * Un toque sin deslizar la deja abierta para elegir con otro toque
 * (también así funciona con TalkBack). Soltar cerca del botón cancela.
 */
export function RuedaNavegacion() {
  const ruta = usePathname();
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const { sesion } = useAuth();
  const { mano, vista, oculta } = usePreferencias();
  const secciones = useMemo(() => seccionesRueda(sesion?.rol), [sesion?.rol]);
  const posiciones = useMemo(() => posicionesAbanico(secciones.length, mano, 106, 228), [secciones.length, mano]);

  const [caja, setCaja] = useState({ w: 0, h: 0 });
  const [abierta, setAbierta] = useState(false);
  const [elegida, setElegida] = useState<number | null>(null);
  const [apertura] = useState(() => new Animated.Value(0));
  // Los manejadores del gesto se crean una vez: leen lo último desde esta ref
  const vivo = useRef({ elegida: null as number | null, movio: false, desde: { x: 0, y: 0 }, inicio: { x: 0, y: 0 }, abierta: false, posiciones, secciones, ruta });
  useEffect(() => {
    vivo.current.posiciones = posiciones;
    vivo.current.secciones = secciones;
    vivo.current.ruta = ruta;
  }, [posiciones, secciones, ruta]);

  const abrir = () => {
    vivo.current.abierta = true;
    setAbierta(true);
    Animated.spring(apertura, { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 6 }).start();
  };
  const cerrar = () => {
    vivo.current.abierta = false;
    vivo.current.elegida = null;
    setElegida(null);
    Animated.timing(apertura, { toValue: 0, duration: 120, useNativeDriver: true }).start(() => setAbierta(false));
  };
  const ir = (i: number) => {
    const destino = vivo.current.secciones[i]?.ruta;
    const actual = vivo.current.ruta;
    cerrar();
    preferencias.marcarVista();
    if (!destino || destino === actual) return;
    if (destino === "/remoto") router.dismissTo("/remoto");
    else if (actual === "/remoto") router.push(destino as Href);
    else router.replace(destino as Href); // entre secciones no se apila: Atrás vuelve a Hoy
  };
  const marcar = (i: number | null) => {
    if (i === vivo.current.elegida) return;
    vivo.current.elegida = i;
    setElegida(i);
    if (i !== null) Vibration.vibrate(12);
  };

  // Toques del botón: se mide el dedo desde el centro del botón (dónde tocó + cuánto se movió en pantalla)
  const alApretar = (e: GestureResponderEvent) => {
    const { locationX, locationY, pageX, pageY } = e.nativeEvent;
    vivo.current.desde = { x: locationX - R, y: locationY - R };
    vivo.current.inicio = { x: pageX, y: pageY };
    vivo.current.movio = false;
    if (!vivo.current.abierta) { abrir(); marcar(null); }
  };
  const alMover = (e: GestureResponderEvent) => {
    const dx = e.nativeEvent.pageX - vivo.current.inicio.x, dy = e.nativeEvent.pageY - vivo.current.inicio.y;
    if (Math.hypot(dx, dy) > 10) vivo.current.movio = true;
    if (vivo.current.movio) marcar(seccionBajo(vivo.current.desde.x + dx, vivo.current.desde.y + dy, vivo.current.posiciones));
  };
  const alSoltar = () => {
    const { movio, elegida: i } = vivo.current;
    if (!movio) { preferencias.marcarVista(); return; } // toque: queda abierta para elegir con otro toque
    if (i !== null) ir(i);
    else cerrar();
  };

  if (oculta || sinRueda(ruta) || secciones.length === 0) return null;

  const derecha = mano === "derecha";
  const abajo = margen.bottom + ARRIBA_DEL_BORDE;
  const cx = derecha ? caja.w - MARGEN_LADO - R : MARGEN_LADO + R;
  const cy = caja.h - abajo - R;
  const sel = elegida !== null ? secciones[elegida] : null;
  const escala = apertura.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={(e: LayoutChangeEvent) => setCaja({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {abierta && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: apertura }]}>
          <Pressable style={[StyleSheet.absoluteFill, s.velo]} onPress={cerrar} accessibilityRole="button" accessibilityLabel="Cerrar el menú" />
          <View style={s.rotulo} pointerEvents="none">
            <Text style={s.rotuloTitulo} accessibilityLiveRegion="polite">{sel ? sel.titulo : "Deslice hasta una sección"}</Text>
            <Text style={s.rotuloDetalle}>{sel ? sel.detalle : "o tóquela · soltar junto al botón cancela"}</Text>
          </View>
          {secciones.map((sec, i) => {
            const p = posiciones[i];
            const on = i === elegida;
            const Icono = sec.icono;
            return (
              <Animated.View key={sec.ruta} style={[s.burbujaCaja, { left: cx + p.x - BURBUJA / 2, top: cy + p.y - BURBUJA / 2, transform: [{ scale: escala }] }]}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${sec.titulo}: ${sec.detalle}`} onPress={() => ir(i)}
                  style={[s.burbuja, on && s.burbujaOn]}>
                  <Icono size={26} color={on ? PALETTE.oscuro : PALETTE.superficie} />
                </Pressable>
                <Text style={[s.burbujaTexto, on && { color: PALETTE.trigo }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{sec.titulo}</Text>
              </Animated.View>
            );
          })}
        </Animated.View>
      )}

      {!vista && !abierta && (
        <View style={[s.ayuda, derecha ? { right: MARGEN_LADO } : { left: MARGEN_LADO }, { bottom: abajo + R * 2 + 12 }]}>
          <Text style={s.ayudaTexto}>Mantenga apretado y deslice el pulgar hasta una sección. O tóquelo una vez.</Text>
          <Pressable accessibilityRole="button" onPress={() => preferencias.marcarVista()} hitSlop={10}><Text style={s.ayudaBoton}>Entendido</Text></Pressable>
        </View>
      )}

      <View
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={alApretar}
        onResponderMove={alMover}
        onResponderRelease={alSoltar}
        onResponderTerminate={cerrar}
        accessible
        accessibilityRole="button"
        accessibilityLabel={abierta ? "Menú de secciones abierto" : "Menú de secciones"}
        accessibilityHint="Mantenga y deslice hasta una sección, o toque para abrir"
        style={[s.boton, derecha ? { right: MARGEN_LADO } : { left: MARGEN_LADO }, { bottom: abajo }, abierta && s.botonAbierto]}
      >
        <Sparkles size={30} color={abierta ? PALETTE.oscuro : PALETTE.superficie} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  velo: { backgroundColor: "rgba(8,20,13,0.86)" },
  rotulo: { position: "absolute", top: 40, left: 24, right: 24, alignItems: "center", gap: 4 },
  rotuloTitulo: { fontFamily: FUENTE.titulo, fontSize: 30, color: PALETTE.superficie, textAlign: "center" },
  rotuloDetalle: { fontFamily: FUENTE.fuerte, fontSize: 15, color: PALETTE.trigo, textAlign: "center" },
  burbujaCaja: { position: "absolute", width: BURBUJA, alignItems: "center" },
  burbuja: {
    width: BURBUJA, height: BURBUJA, borderRadius: BURBUJA / 2, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,253,248,0.14)", borderWidth: 2, borderColor: "rgba(255,255,255,0.3)",
  },
  burbujaOn: { backgroundColor: PALETTE.trigo, borderColor: PALETTE.superficie, transform: [{ scale: 1.22 }] },
  burbujaTexto: { marginTop: 4, width: 96, textAlign: "center", fontFamily: FUENTE.fuerte, fontSize: 12, color: PALETTE.superficie },
  boton: {
    position: "absolute", width: R * 2, height: R * 2, borderRadius: R, alignItems: "center", justifyContent: "center",
    backgroundColor: PALETTE.oscuro, borderWidth: 3, borderColor: PALETTE.trigo,
    shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 10,
  },
  botonAbierto: { backgroundColor: PALETTE.trigo, borderColor: PALETTE.superficie },
  ayuda: { position: "absolute", maxWidth: 250, padding: 12, gap: 8, borderRadius: 16, backgroundColor: PALETTE.oscuro, elevation: 12 },
  ayudaTexto: { fontFamily: FUENTE.texto, fontSize: 15, color: PALETTE.superficie },
  ayudaBoton: { fontFamily: FUENTE.fuerte, fontSize: 15, color: PALETTE.trigo, textAlign: "right" },
});
