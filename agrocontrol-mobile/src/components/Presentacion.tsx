import * as SecureStore from "expo-secure-store";
import { ClipboardCheck, Sprout, Users, type LucideIcon } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FUENTE, PALETTE } from "../theme/palette";
import { Boton, Hero, Insignia } from "./ui";

const CLAVE = "agrocontrol_presentacion_vista";
const PUNTOS: { icono: LucideIcon; titulo: string; texto: string }[] = [
  { icono: Sprout, titulo: "Sus parcelas", texto: "Qué hay sembrado, el mapa y el clima." },
  { icono: ClipboardCheck, titulo: "El trabajo del día", texto: "Qué labor está hecha y cuál falta." },
  { icono: Users, titulo: "Su equipo", texto: "Quién está activo, por qué falta alguien y a quién queda por pagar." },
];

// Bienvenida al abrir la app por primera vez. Si el almacén falla, no se muestra: nunca bloquea la entrada.
export function Presentacion() {
  const [visible, setVisible] = useState(false);
  const margen = useSafeAreaInsets();
  useEffect(() => {
    SecureStore.getItemAsync(CLAVE).then((v) => setVisible(v !== "1")).catch(() => undefined);
  }, []);
  const cerrar = () => {
    setVisible(false);
    SecureStore.setItemAsync(CLAVE, "1").catch(() => undefined);
  };
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={cerrar}>
      <ScrollView style={styles.fondo} contentContainerStyle={[styles.contenido, { paddingTop: margen.top + 20, paddingBottom: margen.bottom + 20 }]}>
        <Hero sobre="BIENVENIDO A" titulo="AgroControl" texto="Su campo, en orden." />
        {PUNTOS.map((p) => (
          <View key={p.titulo} style={styles.punto}>
            <Insignia icono={p.icono} color={PALETTE.acento} tamano={52} />
            <View style={styles.texto}>
              <Text style={styles.titulo}>{p.titulo}</Text>
              <Text style={styles.detalle}>{p.texto}</Text>
            </View>
          </View>
        ))}
        <Boton texto="Empezar" alPulsar={cerrar} />
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { backgroundColor: PALETTE.fondo },
  contenido: { flexGrow: 1, justifyContent: "center", gap: 22, paddingHorizontal: 20 },
  punto: { flexDirection: "row", alignItems: "center", gap: 14 },
  texto: { flex: 1, gap: 2 },
  titulo: { fontFamily: FUENTE.titulo, fontSize: 18, color: PALETTE.texto },
  detalle: { fontFamily: FUENTE.texto, fontSize: 15, color: PALETTE.textoSuave },
});
