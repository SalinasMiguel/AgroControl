import { useRouter, type Href } from "expo-router";
import { Hand, LogOut } from "lucide-react-native";
import { Alert, Text, View } from "react-native";
import { GRUPOS } from "../../components/navegacion/secciones";
import { Boton, Opcion, Pantalla, TarjetaMenu, estilos } from "../../components/ui";
import { puedeVer } from "../../domain/gestion";
import { registrarError } from "../../infra/log/registro";
import { contarPendientes } from "../../offline/cache";
import { useAuth } from "../../state/AuthContext";
import { preferencias, usePreferencias } from "../../state/preferencias";
import { PALETTE } from "../../theme/palette";

// "Todo": cada sección de la app agrupada por colores, la mano de la rueda y la sesión.
export default function Todo() {
  const router = useRouter();
  const { sesion, esAdmin, salir } = useAuth();
  const { mano } = usePreferencias();

  const cerrar = async () => {
    let pendientes: number;
    try {
      pendientes = await contarPendientes();
    } catch (e) {
      // No se sabe si hay cambios sin enviar: en vez de suponer 0, se registra y se pide confirmación.
      registrarError("contar cambios pendientes al cerrar sesión", e);
      Alert.alert("No se pudo revisar la copia local", "Puede haber cambios sin sincronizar que se perderían al cerrar sesión.", [
        { text: "Cancelar", style: "cancel" },
        { text: "Cerrar igual", style: "destructive", onPress: () => void salir() },
      ]);
      return;
    }
    if (pendientes === 0) return salir();
    Alert.alert("Hay cambios sin sincronizar", `Si cierra sesión se pierden ${pendientes} cambio(s).`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Cerrar igual", style: "destructive", onPress: () => void salir() },
    ]);
  };

  return (
    <Pantalla>
      {!esAdmin && <Text style={estilos.texto}>Su rol consulta predios y parcelas; solo el administrador los modifica.</Text>}
      {GRUPOS.map((g) => {
        const visibles = g.entradas.filter((e) => !e.modulo || puedeVer(sesion?.rol, e.modulo));
        return visibles.length === 0 ? null : (
          <View key={g.nombre} style={estilos.bloque}>
            <Text style={estilos.subtitulo}>{g.nombre}</Text>
            <View style={estilos.rejilla}>
              {visibles.map((e) => <TarjetaMenu key={e.ruta} titulo={e.titulo} detalle={e.detalle} color={g.color} icono={e.icono} alPulsar={() => router.push(`/remoto/${e.ruta}` as Href)} />)}
            </View>
          </View>
        );
      })}
      <View style={estilos.bloque}>
        <Text style={estilos.subtitulo}>Botón de la rueda</Text>
        <Opcion texto="A la derecha (uso la mano derecha)" elegida={mano === "derecha"} alElegir={() => preferencias.elegirMano("derecha")} />
        <Opcion texto="A la izquierda (uso la mano izquierda)" elegida={mano === "izquierda"} alElegir={() => preferencias.elegirMano("izquierda")} />
        <Boton tipo="borde" icono={Hand} texto="Ver otra vez cómo se usa" alPulsar={() => preferencias.mostrarAyuda()} />
      </View>
      <Boton tipo="peligro" icono={LogOut} texto="Cerrar sesión" alPulsar={() => void cerrar()} />
      <Text style={[estilos.texto, { textAlign: "center", color: PALETTE.acento, textDecorationLine: "underline", paddingVertical: 8 }]}
        accessibilityRole="link" onPress={() => router.push({ pathname: "/", params: { practica: "1" } })}>
        Práctica sin servidor (datos de ejemplo)
      </Text>
    </Pantalla>
  );
}
