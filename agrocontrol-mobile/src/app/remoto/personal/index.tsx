import { HardHat, Users } from "lucide-react-native";
import { useState } from "react";
import { ListaConsulta } from "../../../components/ListaConsulta";
import { Fichas, Renglon } from "../../../components/ui";
import { bs } from "../../../domain/gestion";
import { useConsulta } from "../../../hooks/useConsulta";
import { gestionApi } from "../../../infra/http/gestionApi";

const COLOR = "#2B6CB0";
const consultar = async () => {
  const [trabajadores, contratistas] = await Promise.all([gestionApi.trabajadores(), gestionApi.contratistas()]);
  return {
    trabajadores: trabajadores.map((t) => ({ id: t.id, nombre: t.nombre, detalle: `${bs(t.tarifaDiaBs)} por día\n${t.activo ? "Activo" : `Inactivo: ${t.motivoInactividad ?? "sin motivo anotado"}`}`, debe: t.porPagarBs })),
    contratistas: contratistas.map((c) => ({ id: c.id, nombre: c.nombre, detalle: c.servicio ?? "Contratista", debe: c.saldoBs })),
  };
};

export default function Personal() {
  const { datos, cargando, error, recargar } = useConsulta(consultar);
  const [grupo, setGrupo] = useState<"trabajadores" | "contratistas">("trabajadores");
  return (
    <ListaConsulta
      datos={datos?.[grupo] ?? null} cargando={cargando} error={error} recargar={recargar} vacio="No hay registros en este grupo." clave={(p) => `${grupo}-${p.id}`}
      cabecera={<Fichas opciones={[{ valor: "trabajadores", texto: "Trabajadores" }, { valor: "contratistas", texto: "Contratistas" }]} valor={grupo} alElegir={setGrupo} />}
      pintar={(p) => <Renglon icono={grupo === "trabajadores" ? Users : HardHat} color={COLOR} titulo={p.nombre} detalle={p.detalle} alerta={p.debe > 0 ? `Por pagar: ${bs(p.debe)}` : undefined} />}
    />
  );
}
