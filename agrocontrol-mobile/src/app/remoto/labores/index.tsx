import { CheckCircle2, ClipboardList, Play } from "lucide-react-native";
import { useState } from "react";
import { Alert, View } from "react-native";
import { ListaConsulta } from "../../../components/ListaConsulta";
import { Aviso, Boton, Campo, Fichas, Pastilla, Renglon, estilos } from "../../../components/ui";
import { cuandoToca, fechaCorta, hoyLocal, nombreEstado, nombreLabor } from "../../../domain/formato";
import { puedeTrabajarLabores } from "../../../domain/gestion";
import { useConsulta } from "../../../hooks/useConsulta";
import { useEnvio } from "../../../hooks/useEnvio";
import { gestionApi } from "../../../infra/http/gestionApi";
import { parcelasApi } from "../../../infra/http/parcelasApi";
import { prediosApi } from "../../../infra/http/prediosApi";
import { useAuth } from "../../../state/AuthContext";
import { PALETTE } from "../../../theme/palette";

const consultar = async () => {
  const [labores, parcelas, predios] = await Promise.all([gestionApi.labores(), parcelasApi.listar(), prediosApi.listar()]);
  return labores
    .map((l) => {
      const parcela = parcelas.find((p) => p.id === l.parcelaId);
      return { ...l, lugar: parcela ? `${predios.find((p) => p.id === parcela.predioId)?.nombre ?? "?"} · ${parcela.codigo}` : "Sin parcela" };
    })
    // Primero lo más urgente: las pendientes por fecha (la atrasada arriba); las hechas, la más reciente arriba
    .sort((a, b) => (abierta(a.estado) === abierta(b.estado)
      ? (abierta(a.estado) ? a.fechaPlan.localeCompare(b.fechaPlan) : b.fechaPlan.localeCompare(a.fechaPlan))
      : abierta(a.estado) ? -1 : 1));
};

const abierta = (estado: string) => estado !== "EJECUTADA" && estado !== "CANCELADA";
const COLOR_ESTADO: Record<string, string> = { EN_CURSO: PALETTE.trigo, EJECUTADA: PALETTE.acento, CANCELADA: PALETTE.textoSuave };
type Filtro = "pendientes" | "hechas" | "todas";

export default function Labores() {
  const { sesion } = useAuth();
  const { datos, cargando, error, recargar } = useConsulta(consultar);
  const [filtro, setFiltro] = useState<Filtro>("pendientes");
  const [busca, setBusca] = useState("");
  const [hecho, setHecho] = useState("");
  const { enviando, error: fallo, enviar } = useEnvio();
  const hoy = hoyLocal();
  const puede = puedeTrabajarLabores(sesion?.rol);

  const cuenta = (f: Filtro) => datos?.filter((l) => f === "todas" || (f === "pendientes" ? abierta(l.estado) : l.estado === "EJECUTADA")).length ?? 0;
  const filtros = [
    { valor: "pendientes" as const, texto: `Pendientes · ${cuenta("pendientes")}` },
    { valor: "hechas" as const, texto: `Hechas · ${cuenta("hechas")}` },
    { valor: "todas" as const, texto: `Todas · ${cuenta("todas")}` },
  ];
  const texto = busca.trim().toLowerCase();
  const visibles = datos?.filter((l) => (filtro === "todas" || (filtro === "pendientes" ? abierta(l.estado) : l.estado === "EJECUTADA"))
    && (!texto || `${nombreLabor(l.tipo)} ${l.lugar}`.toLowerCase().includes(texto))) ?? null;

  const cambiar = (accion: () => Promise<unknown>, aviso: string) => void enviar(async () => {
    await accion();
    setHecho(aviso);
    await recargar();
  });
  const marcarHecha = (l: { id: number; tipo: string; lugar: string }) =>
    Alert.alert("¿Marcar como hecha?", `${nombreLabor(l.tipo)} en ${l.lugar}, con fecha de hoy.`, [
      { text: "Todavía no", style: "cancel" },
      { text: "Sí, está hecha", onPress: () => cambiar(() => gestionApi.ejecutarLabor(l.id, hoy), `${nombreLabor(l.tipo)} marcada como hecha.`) },
    ]);

  return (
    <ListaConsulta
      datos={visibles} cargando={cargando} error={error} recargar={recargar}
      vacio={texto ? "Ninguna labor coincide con la búsqueda." : filtro === "pendientes" ? "¡Todo al día! No hay labores pendientes." : "No hay labores en este grupo."}
      clave={(l) => String(l.id)}
      cabecera={
        <View style={estilos.bloque}>
          <Fichas opciones={filtros} valor={filtro} alElegir={(f) => { setFiltro(f); setHecho(""); }} />
          <Campo etiqueta="Buscar" placeholder="Tipo de labor o parcela" value={busca} onChangeText={setBusca} returnKeyType="search" />
          {fallo && <Aviso tipo="error" texto={fallo} />}
          {hecho !== "" && !fallo && <Aviso texto={hecho} />}
        </View>
      }
      pintar={(l) => {
        const cuando = abierta(l.estado) ? cuandoToca(l.fechaPlan, hoy) : null;
        const color = COLOR_ESTADO[l.estado] ?? "#2B6CB0";
        return (
          <Renglon
            icono={l.estado === "EJECUTADA" ? CheckCircle2 : ClipboardList} color={color}
            titulo={nombreLabor(l.tipo)}
            detalle={`${l.lugar}\nPlanificada para el ${fechaCorta(l.fechaPlan)}`}
            alerta={cuando?.atrasada ? cuando.texto : undefined}
          >
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
              <Pastilla texto={nombreEstado(l.estado)} color={color} />
              {cuando && !cuando.atrasada && <Pastilla texto={cuando.texto} color={PALETTE.almacen} />}
            </View>
            {puede && (l.estado === "PLANIFICADA" || l.estado === "ASIGNADA") && (
              <Boton tipo="borde" icono={Play} texto="Empezar ahora" ocupado={enviando} alPulsar={() => cambiar(() => gestionApi.iniciarLabor(l.id), `${nombreLabor(l.tipo)} empezada. Cuando termine, márquela como hecha.`)} />
            )}
            {puede && l.estado === "EN_CURSO" && <Boton icono={CheckCircle2} texto="Marcar como hecha" ocupado={enviando} alPulsar={() => marcarHecha(l)} />}
          </Renglon>
        );
      }}
    />
  );
}
