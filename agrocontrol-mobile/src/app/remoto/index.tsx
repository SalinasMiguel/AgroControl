import { useRouter, type Href } from "expo-router";
import { Camera, ChartPie, CloudSun, LandPlot, LogOut, Map, Package, ClipboardList, Sprout, Tractor, TriangleAlert, Users, Wallet, WifiOff, type LucideIcon } from "lucide-react-native";
import { Alert, Text, View } from "react-native";
import { AccesoHoy, Boton, Hero, Pantalla, Renglon, TarjetaMenu, estilos } from "../../components/ui";
import { cuandoToca, hoyLocal, nombreLabor } from "../../domain/formato";
import { useConsulta } from "../../hooks/useConsulta";
import { gestionApi } from "../../infra/http/gestionApi";
import { puedeVer, type Modulo } from "../../domain/gestion";
import { registrarError } from "../../infra/log/registro";
import { contarPendientes } from "../../offline/cache";
import { useAuth } from "../../state/AuthContext";
import { PALETTE } from "../../theme/palette";

type Entrada = { titulo: string; detalle: string; ruta: string; icono: LucideIcon; modulo?: Modulo };
const GRUPOS: { nombre: string; color: string; entradas: Entrada[] }[] = [
  {
    nombre: "Campo",
    color: PALETTE.campo,
    entradas: [
      { titulo: "Estado del campo", detalle: "Resumen por predio", ruta: "campo", icono: ChartPie },
      { titulo: "Mapa", detalle: "Lotes en satélite", ruta: "mapa", icono: Map },
      { titulo: "Clima", detalle: "Lluvia y fumigación", ruta: "clima", icono: CloudSun },
      { titulo: "Labores", detalle: "Trabajo del día", ruta: "labores", icono: ClipboardList, modulo: "labores" },
      { titulo: "Predios", detalle: "Estancias y campos", ruta: "predios", icono: LandPlot },
      { titulo: "Parcelas", detalle: "Lotes y hectáreas", ruta: "parcelas", icono: Sprout },
      { titulo: "Incidencias y fotos", detalle: "Plagas y problemas", ruta: "incidencias", icono: TriangleAlert, modulo: "incidencias" },
      { titulo: "Sin conexión", detalle: "Editar sin señal", ruta: "offline", icono: WifiOff },
    ],
  },
  {
    nombre: "Almacén y equipos",
    color: PALETTE.almacen,
    entradas: [
      { titulo: "Insumos", detalle: "Stock disponible", ruta: "insumos", icono: Package, modulo: "insumos" },
      { titulo: "Maquinaria", detalle: "Horas y mantenimiento", ruta: "maquinaria", icono: Tractor, modulo: "maquinaria" },
    ],
  },
  {
    nombre: "Plata",
    color: "#2B6CB0",
    entradas: [
      { titulo: "Personal", detalle: "Jornales y contratistas", ruta: "personal", icono: Users, modulo: "personal" },
      { titulo: "Finanzas", detalle: "Deudas y márgenes", ruta: "finanzas", icono: Wallet, modulo: "finanzas" },
    ],
  },
];

// Lo que importa hoy. Si una consulta falla (sin red, rol sin permiso), el panel muestra lo que sí llegó.
const consultarHoy = async () => {
  const [labores, mapa] = await Promise.all([gestionApi.labores().catch(() => null), gestionApi.mapa().catch(() => null)]);
  const hoy = hoyLocal();
  const pendientes = (labores ?? []).filter((l) => l.estado !== "EJECUTADA" && l.estado !== "CANCELADA")
    .sort((a, b) => a.fechaPlan.localeCompare(b.fechaPlan));
  return {
    urgentes: labores ? pendientes.filter((l) => l.fechaPlan <= hoy).length : null,
    proximas: pendientes.slice(0, 2),
    incidencias: mapa ? mapa.incidencias.filter((i) => i.estado !== "RESUELTA" && i.estado !== "ANULADA").length : null,
    sinUbicar: mapa ? mapa.parcelas.filter((p) => p.latitud === null).length : null,
  };
};

export default function MenuRemoto() {
  const router = useRouter();
  const { sesion, esAdmin, salir } = useAuth();
  const hoy = useConsulta(consultarHoy);
  const ir = (ruta: string) => router.push(`/remoto/${ruta}` as Href);
  const veIncidencias = puedeVer(sesion?.rol, "incidencias");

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
    <Pantalla alRefrescar={hoy.recargar} refrescando={hoy.cargando && hoy.datos !== null}>
      <Hero sobre={sesion?.rol.replaceAll("_", " ") ?? ""} titulo={`Hola, ${sesion?.nombreCompleto.split(" ")[0] ?? ""}`} texto="Esto es lo que tiene para hoy." />
      <View style={estilos.bloque}>
        <Text style={estilos.subtitulo}>Hoy</Text>
        <View style={estilos.rejilla}>
          <AccesoHoy icono={ClipboardList} color={hoy.datos?.urgentes ? PALETTE.inactivo : PALETTE.acento}
            numero={hoy.datos?.urgentes ?? "…"} texto={hoy.datos?.urgentes === 0 ? "Labores al día" : "Labores para hoy o atrasadas"} alPulsar={() => ir("labores")} />
          {veIncidencias && (
            <AccesoHoy icono={TriangleAlert} color={hoy.datos?.incidencias ? PALETTE.almacen : PALETTE.acento}
              numero={hoy.datos?.incidencias ?? "…"} texto="Problemas sin resolver" alPulsar={() => ir("incidencias")} />
          )}
          {veIncidencias && <AccesoHoy icono={Camera} color={PALETTE.inactivo} texto="Reportar un problema con foto" alPulsar={() => ir("incidencias/nueva")} />}
          <AccesoHoy icono={Map} color="#2B6CB0" texto={hoy.datos?.sinUbicar ? `Ver lotes · ${hoy.datos.sinUbicar} sin delinear` : "Ver mis lotes en el mapa"} alPulsar={() => ir("mapa")} />
        </View>
        {hoy.datos && hoy.datos.proximas.length > 0 && <Text style={estilos.subtitulo}>Lo próximo</Text>}
        {hoy.datos?.proximas.map((l) => {
          const cuando = cuandoToca(l.fechaPlan, hoyLocal());
          return (
            <Renglon key={l.id} icono={ClipboardList} color={cuando?.atrasada ? PALETTE.inactivo : PALETTE.acento} titulo={nombreLabor(l.tipo)}
              detalle={cuando && !cuando.atrasada ? cuando.texto : undefined} alerta={cuando?.atrasada ? cuando.texto : undefined} alPulsar={() => ir("labores")} />
          );
        })}
      </View>
      {!esAdmin && <Text style={estilos.texto}>Su rol consulta predios y parcelas; solo el administrador los modifica.</Text>}
      {GRUPOS.map((g) => {
        const visibles = g.entradas.filter((e) => !e.modulo || puedeVer(sesion?.rol, e.modulo));
        return visibles.length === 0 ? null : (
          <View key={g.nombre} style={estilos.bloque}>
            <Text style={estilos.subtitulo}>{g.nombre === "Campo" ? "Todo el campo" : g.nombre}</Text>
            <View style={estilos.rejilla}>
              {visibles.map((e) => <TarjetaMenu key={e.ruta} titulo={e.titulo} detalle={e.detalle} color={g.color} icono={e.icono} alPulsar={() => ir(e.ruta)} />)}
            </View>
          </View>
        );
      })}
      <Boton tipo="peligro" icono={LogOut} texto="Cerrar sesión" alPulsar={() => void cerrar()} />
    </Pantalla>
  );
}
