import { Link, Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { LandPlot, Sprout } from "lucide-react-native";
import { Text, View } from "react-native";
import { MetricCard } from "../components/MetricCard";
import { Boton, Hero, Pantalla, TarjetaMenu, estilos } from "../components/ui";
import { useResumenAgro } from "../hooks/useResumenAgro";
import { useAuth } from "../state/AuthContext";
import { FUENTE, PALETTE } from "../theme/palette";

export default function Inicio() {
  const router = useRouter();
  const { sesion } = useAuth();
  const resumen = useResumenAgro();
  // Con sesión abierta se va directo a lo de hoy; la práctica se abre a propósito desde el inicio (?practica=1)
  const { practica } = useLocalSearchParams<{ practica?: string }>();
  if (sesion && !practica) return <Redirect href="/remoto" />;
  return (
    <Pantalla>
      <Hero sobre="AGROCONTROL" titulo="Su campo, en orden" texto={sesion ? `Sesión de ${sesion.nombreCompleto}.` : "Inicie sesión para ver sus predios."} />
      <Boton texto={sesion ? "Entrar al sistema" : "Iniciar sesión"} alPulsar={() => router.push("/remoto")} />

      <Text style={estilos.titulo}>Práctica local</Text>
      <Text style={estilos.texto}>Datos de EJEMPLO en memoria, no son los de su campo: se reinician al cerrar la app.</Text>
      <View style={estilos.fila}>
        <MetricCard etiqueta="Predios" valor={resumen.predios} />
        <MetricCard etiqueta="Parcelas" valor={resumen.parcelas} />
        <MetricCard etiqueta="Sembradas" valor={resumen.sembradas} />
      </View>
      <View style={estilos.rejilla}>
        <TarjetaMenu titulo="Predios" detalle="Estancias y campos" color={PALETTE.campo} icono={LandPlot} alPulsar={() => router.push("/predios")} />
        <TarjetaMenu titulo="Parcelas" detalle="Lotes y hectáreas" color={PALETTE.almacen} icono={Sprout} alPulsar={() => router.push("/parcelas")} />
      </View>

      <Link href="/diagnostico" style={{ color: PALETTE.acento, fontFamily: FUENTE.texto, fontSize: 16, paddingVertical: 12, textAlign: "center", textDecorationLine: "underline" }}>
        Diagnóstico de conexión
      </Link>
    </Pantalla>
  );
}
