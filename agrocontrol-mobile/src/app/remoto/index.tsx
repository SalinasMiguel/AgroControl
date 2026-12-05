import { useRouter, type Href } from "expo-router";
import { Camera, ClipboardList, LayoutGrid, Map, TriangleAlert } from "lucide-react-native";
import { Text, View } from "react-native";
import { AccesoHoy, Hero, Pantalla, Renglon, estilos } from "../../components/ui";
import { cuandoToca, hoyLocal, nombreLabor } from "../../domain/formato";
import { useConsulta } from "../../hooks/useConsulta";
import { gestionApi } from "../../infra/http/gestionApi";
import { puedeVer } from "../../domain/gestion";
import { useAuth } from "../../state/AuthContext";
import { PALETTE } from "../../theme/palette";

// Lo que importa hoy. Si una consulta falla (sin red, rol sin permiso), el panel muestra lo que sí llegó.
const consultarHoy = async () => {
  const [labores, mapa] = await Promise.all([gestionApi.labores().catch(() => null), gestionApi.mapa().catch(() => null)]);
  const lugar = (parcelaId: number) => {
    const p = mapa?.parcelas.find((x) => x.id === parcelaId);
    return p ? `${p.predio} · ${p.codigo}` : null;
  };
  const hoy = hoyLocal();
  const pendientes = (labores ?? []).filter((l) => l.estado !== "EJECUTADA" && l.estado !== "CANCELADA")
    .sort((a, b) => a.fechaPlan.localeCompare(b.fechaPlan));
  return {
    urgentes: labores ? pendientes.filter((l) => l.fechaPlan <= hoy).length : null,
    proximas: pendientes.slice(0, 2).map((l) => ({ ...l, lugar: lugar(l.parcelaId) })),
    incidencias: mapa ? mapa.incidencias.filter((i) => i.estado !== "RESUELTA" && i.estado !== "ANULADA").length : null,
    sinUbicar: mapa ? mapa.parcelas.filter((p) => p.latitud === null).length : null,
  };
};

export default function MenuRemoto() {
  const router = useRouter();
  const { sesion } = useAuth();
  const hoy = useConsulta(consultarHoy);
  const ir = (ruta: string) => router.push(`/remoto/${ruta}` as Href);
  const veIncidencias = puedeVer(sesion?.rol, "incidencias");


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
          <AccesoHoy icono={LayoutGrid} color={PALETTE.gestion} texto="Todo: insumos, máquinas, plata…" alPulsar={() => ir("todo")} />
          <AccesoHoy icono={Map} color="#2B6CB0" texto={hoy.datos?.sinUbicar ? `Ver lotes · ${hoy.datos.sinUbicar} sin delinear` : "Ver mis lotes en el mapa"} alPulsar={() => ir("mapa")} />
        </View>
        {hoy.datos && hoy.datos.proximas.length > 0 && <Text style={estilos.subtitulo}>Lo próximo</Text>}
        {hoy.datos?.proximas.map((l) => {
          const cuando = cuandoToca(l.fechaPlan, hoyLocal());
          return (
            <Renglon key={l.id} icono={ClipboardList} color={cuando?.atrasada ? PALETTE.inactivo : PALETTE.acento} titulo={nombreLabor(l.tipo)}
              detalle={[l.lugar, cuando && !cuando.atrasada ? cuando.texto : null].filter(Boolean).join(" · ") || undefined}
              alerta={cuando?.atrasada ? cuando.texto : undefined} alPulsar={() => ir("labores")} />
          );
        })}
      </View>
    </Pantalla>
  );
}
