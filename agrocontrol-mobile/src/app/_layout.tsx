import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Presentacion } from "../components/Presentacion";
import { useVigilarRed } from "../hooks/useConexion";
import { AgroProvider } from "../state/AgroContext";
import { AuthProvider } from "../state/AuthContext";
import { FUENTE, PALETTE } from "../theme/palette";

// Envuelve TODAS las rutas: sesión, datos locales y la pila (Stack) de pantallas.
export default function RootLayout() {
  useVigilarRed(); // estado de red de Android (NetInfo) para toda la app
  return (
    <AuthProvider>
      <AgroProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: PALETTE.oscuro },
            headerTintColor: PALETTE.superficie,
            headerTitleStyle: { fontFamily: FUENTE.titulo },
            contentStyle: { backgroundColor: PALETTE.fondo },
          }}
        >
          <Stack.Screen name="index" options={{ title: "AgroControl" }} />
          <Stack.Screen name="login" options={{ title: "Iniciar sesión" }} />
          <Stack.Screen name="diagnostico" options={{ title: "Diagnóstico de conexión" }} />
          <Stack.Screen name="predios/index" options={{ title: "Predios (local)" }} />
          <Stack.Screen name="predios/nuevo" options={{ title: "Nuevo predio (local)" }} />
          <Stack.Screen name="predios/[id]" options={{ title: "Predio (local)" }} />
          <Stack.Screen name="predios/editar/[id]" options={{ title: "Editar predio (local)" }} />
          <Stack.Screen name="parcelas/index" options={{ title: "Parcelas (local)" }} />
          <Stack.Screen name="parcelas/nuevo" options={{ title: "Nueva parcela (local)" }} />
          <Stack.Screen name="parcelas/[id]" options={{ title: "Parcela (local)" }} />
          <Stack.Screen name="parcelas/editar/[id]" options={{ title: "Editar parcela (local)" }} />
          <Stack.Screen name="remoto" options={{ headerShown: false }} />
          <Stack.Screen name="+not-found" options={{ title: "Ruta inexistente" }} />
        </Stack>
        <Presentacion />
      </AgroProvider>
    </AuthProvider>
  );
}
