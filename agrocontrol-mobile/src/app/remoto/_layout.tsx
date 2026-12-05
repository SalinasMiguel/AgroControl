import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { AvisoRed } from "../../components/AvisoRed";
import { RuedaNavegacion } from "../../components/navegacion/RuedaNavegacion";
import { useAuth } from "../../state/AuthContext";
import { FUENTE, PALETTE } from "../../theme/palette";

// Sin sesión no se monta ninguna pantalla de esta carpeta, tampoco con Atrás.
// Es protección VISUAL: la real la hace Spring Security en cada endpoint.
export default function RemotoLayout() {
  const { sesion, cargando } = useAuth();
  if (cargando) return <ActivityIndicator style={{ flex: 1 }} color={PALETTE.acento} />;
  if (!sesion) return <Redirect href="/login" />;
  return (
    <View style={{ flex: 1 }}>
    {/* La rueda va sobre las pantallas pero arriba del aviso de red */}
    <View style={{ flex: 1 }}>
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: PALETTE.oscuro },
        headerTintColor: PALETTE.superficie,
        headerTitleStyle: { fontFamily: FUENTE.titulo },
        contentStyle: { backgroundColor: PALETTE.fondo },
      }}
    >
      <Stack.Screen name="index" options={{ title: "AgroControl" }} />
      <Stack.Screen name="todo" options={{ title: "Todo" }} />
      <Stack.Screen name="mapa/index" options={{ title: "Mapa" }} />
      <Stack.Screen name="clima/index" options={{ title: "Clima" }} />
      <Stack.Screen name="labores/index" options={{ title: "Labores" }} />
      <Stack.Screen name="insumos/index" options={{ title: "Insumos" }} />
      <Stack.Screen name="maquinaria/index" options={{ title: "Maquinaria" }} />
      <Stack.Screen name="personal/index" options={{ title: "Personal" }} />
      <Stack.Screen name="finanzas/index" options={{ title: "Finanzas" }} />
      <Stack.Screen name="campo/index" options={{ title: "Estado del campo" }} />
      <Stack.Screen name="campo/[id]" options={{ title: "Ficha del predio" }} />
      <Stack.Screen name="predios/index" options={{ title: "Predios" }} />
      <Stack.Screen name="predios/nuevo" options={{ title: "Nuevo predio" }} />
      <Stack.Screen name="predios/[id]" options={{ title: "Predio" }} />
      <Stack.Screen name="predios/editar/[id]" options={{ title: "Editar predio" }} />
      <Stack.Screen name="parcelas/index" options={{ title: "Parcelas" }} />
      <Stack.Screen name="parcelas/nuevo" options={{ title: "Nueva parcela" }} />
      <Stack.Screen name="parcelas/[id]" options={{ title: "Parcela" }} />
      <Stack.Screen name="parcelas/editar/[id]" options={{ title: "Editar parcela" }} />
      <Stack.Screen name="offline/index" options={{ title: "Sin conexión" }} />
      <Stack.Screen name="offline/nuevo" options={{ title: "Nuevo predio sin conexión" }} />
      <Stack.Screen name="offline/[id]" options={{ title: "Editar sin conexión" }} />
      <Stack.Screen name="incidencias/index" options={{ title: "Incidencias" }} />
      <Stack.Screen name="incidencias/nueva" options={{ title: "Nueva incidencia" }} />
      <Stack.Screen name="incidencias/[id]" options={{ title: "Fotos de la incidencia" }} />
    </Stack>
    <RuedaNavegacion />
    </View>
    <AvisoRed />
    </View>
  );
}
