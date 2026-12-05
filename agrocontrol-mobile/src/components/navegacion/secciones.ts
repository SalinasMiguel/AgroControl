import { Camera, ChartPie, ClipboardList, CloudSun, House, LandPlot, LayoutGrid, Map, Package, Sprout, Tractor, TriangleAlert, Users, Wallet, WifiOff, type LucideIcon } from "lucide-react-native";
import { puedeVer, type Modulo } from "../../domain/gestion";
import { PALETTE } from "../../theme/palette";

// Secciones de la app móvil: las usan la rueda de navegación y la pantalla "Todo".
export type Entrada = { titulo: string; detalle: string; ruta: string; icono: LucideIcon; modulo?: Modulo };
export const GRUPOS: { nombre: string; color: string; entradas: Entrada[] }[] = [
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


// La rueda en abanico: las 3 primeras quedan pegadas al pulgar.
export type SeccionRueda = { ruta: string; titulo: string; detalle: string; icono: LucideIcon; modulo?: Modulo };
const RUEDA: SeccionRueda[] = [
  { ruta: "/remoto", titulo: "Hoy", detalle: "Lo que toca hoy", icono: House },
  { ruta: "/remoto/mapa", titulo: "Mapa", detalle: "Ver, medir y delinear lotes", icono: Map },
  { ruta: "/remoto/labores", titulo: "Labores", detalle: "Empezar y marcar hechas", icono: ClipboardList, modulo: "labores" },
  { ruta: "/remoto/incidencias/nueva", titulo: "Reportar", detalle: "Un problema con foto", icono: Camera, modulo: "incidencias" },
  { ruta: "/remoto/incidencias", titulo: "Problemas", detalle: "Lo que falta resolver", icono: TriangleAlert, modulo: "incidencias" },
  { ruta: "/remoto/clima", titulo: "Clima", detalle: "Lluvia y cuándo fumigar", icono: CloudSun },
  { ruta: "/remoto/predios", titulo: "Predios", detalle: "Estancias y lotes", icono: LandPlot },
  { ruta: "/remoto/todo", titulo: "Todo", detalle: "Insumos, máquinas, plata y más", icono: LayoutGrid },
];
export const seccionesRueda = (rol: string | undefined) => RUEDA.filter((r) => !r.modulo || puedeVer(rol, r.modulo));
