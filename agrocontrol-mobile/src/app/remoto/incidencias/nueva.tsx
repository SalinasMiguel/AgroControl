import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { Aviso, Boton, Campo, EstadoConsulta, Opcion, Pantalla, estilos } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { useEnvio } from "../../../hooks/useEnvio";
import { gestionApi } from "../../../infra/http/gestionApi";
import { incidenciasApi, TIPOS, type TipoIncidencia } from "../../../infra/http/incidenciasApi";
import { registrarError } from "../../../infra/log/registro";
import { nombreEstado } from "../../../domain/formato";
import { parcelasApi } from "../../../infra/http/parcelasApi";
import { prediosApi } from "../../../infra/http/prediosApi";

const consultar = async () => {
  const [parcelas, predios] = await Promise.all([parcelasApi.listar(), prediosApi.listar()]);
  return parcelas.map((p) => ({ id: p.id, texto: `${predios.find((x) => x.id === p.predioId)?.nombre ?? "?"} · ${p.codigo}` }));
};

export default function NuevaIncidencia() {
  const router = useRouter();
  // Si viene del mapa: el punto tocado y la parcela que lo contiene
  const params = useLocalSearchParams<{ lat?: string; lng?: string; parcelaId?: string }>();
  const punto = params.lat && params.lng && Number.isFinite(Number(params.lat)) && Number.isFinite(Number(params.lng))
    ? { lat: Number(params.lat), lng: Number(params.lng) } : null;
  const { datos: parcelas, cargando, error, recargar } = useConsulta(consultar);
  const [parcelaId, setParcelaId] = useState<number | null>(params.parcelaId ? Number(params.parcelaId) : null);
  const [tipo, setTipo] = useState<TipoIncidencia>("PLAGA");
  const [descripcion, setDescripcion] = useState("");
  const envio = useEnvio();

  const guardar = () =>
    envio.enviar(async () => {
      if (parcelaId === null) throw new Error("Elija la parcela.");
      if (descripcion.trim().length < 5) throw new Error("Describa el problema (mínimo 5 caracteres).");
      const creada = await incidenciasApi.crear({ parcelaId, tipo, descripcion: descripcion.trim() });
      // El punto es un dato extra: si no se guarda, la incidencia ya existe y se ubica por la foto o la parcela
      if (punto) await gestionApi.ubicarIncidencia(creada.id, punto.lat, punto.lng).catch((e: unknown) => registrarError("ubicar la incidencia", e));
      router.replace({ pathname: "/remoto/incidencias/[id]", params: { id: String(creada.id) } });
    });

  return (
    <Pantalla>
      <EstadoConsulta cargando={cargando && !parcelas} error={error} alReintentar={recargar} />
      {punto && <Aviso texto="Lugar marcado en el mapa. Después del registro puede agregar fotos." />}
      <Campo etiqueta="¿Qué pasó?" value={descripcion} onChangeText={setDescripcion} multiline maxLength={1000} />
      <Text style={estilos.etiqueta}>Tipo</Text>
      {TIPOS.map((t) => <Opcion key={t} texto={nombreEstado(t)} elegida={tipo === t} alElegir={() => setTipo(t)} />)}
      <Text style={estilos.etiqueta}>Parcela</Text>
      {parcelas?.map((p) => <Opcion key={p.id} texto={p.texto} elegida={parcelaId === p.id} alElegir={() => setParcelaId(p.id)} />)}
      {envio.error && <Aviso tipo="error" texto={envio.error} />}
      <Boton texto="Registrar incidencia" ocupado={envio.enviando} alPulsar={() => void guardar()} />
    </Pantalla>
  );
}
