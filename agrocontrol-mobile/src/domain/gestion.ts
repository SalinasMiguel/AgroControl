import type { ParcelaGeo, PronosticoHoras } from "../models/gestion";

// Reglas puras: sin React, sin red. Se prueban con Vitest.
export const bs = (monto: number | null | undefined): string =>
  monto === null || monto === undefined ? "—" : `Bs ${Math.round(monto).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

export type Modulo = "labores" | "insumos" | "maquinaria" | "personal" | "finanzas" | "incidencias";
const TODOS = ["ADMINISTRADOR", "JEFE_DE_CAMPO", "OPERARIO", "ALMACENERO", "SUPERVISOR"];
const ROLES: Record<Modulo, readonly string[]> = {
  labores: TODOS,
  insumos: TODOS,
  maquinaria: TODOS,
  personal: ["ADMINISTRADOR", "JEFE_DE_CAMPO"],
  finanzas: ["ADMINISTRADOR", "JEFE_DE_CAMPO"],
  incidencias: ["ADMINISTRADOR", "JEFE_DE_CAMPO", "OPERARIO", "SUPERVISOR"],
};
// Solo decide qué se muestra. Quien protege es Spring Security (403).
export const puedeVer = (rol: string | undefined, modulo: Modulo): boolean => rol !== undefined && ROLES[modulo].includes(rol.replaceAll(" ", "_"));
export const puedeTrabajarLabores = (rol: string | undefined): boolean => ["ADMINISTRADOR", "JEFE_DE_CAMPO", "OPERARIO"].includes((rol ?? "").replaceAll(" ", "_"));

// Delinear lotes en el mapa: igual que en la web (campanas.gestionar).
export const puedeDelinear = (rol: string | undefined): boolean => ["ADMINISTRADOR", "JEFE_DE_CAMPO"].includes((rol ?? "").replaceAll(" ", "_"));

// Centro para pedir el clima: la primera parcela ubicada.
export const primeraUbicada = (parcelas: readonly ParcelaGeo[]) => parcelas.find((p) => p.latitud !== null && p.longitud !== null) ?? null;

export type Ventana = { desde: string; hasta: string; horas: number };

// Para fumigar: viento 3–15 km/h, ráfagas < 25, hasta 30 °C, humedad ≥ 50 % y sin lluvia en las 2 h siguientes.
// `ahora` llega como texto local ("2026-12-02T15"), igual que las horas del pronóstico.
export function ventanasDeFumigacion(h: PronosticoHoras, ahora: string, horas = 48): Ventana[] {
  const buena = (i: number) =>
    h.wind_speed_10m[i] >= 3 && h.wind_speed_10m[i] <= 15 && h.wind_gusts_10m[i] < 25 &&
    h.temperature_2m[i] <= 30 && h.relative_humidity_2m[i] >= 50 &&
    [0, 1, 2].every((k) => (h.precipitation_probability[i + k] ?? 0) < 30 && (h.precipitation[i + k] ?? 0) < 0.2);
  const inicio = Math.max(0, h.time.findIndex((t) => t.slice(0, 13) >= ahora));
  const ventanas: Ventana[] = [];
  for (let i = inicio; i < Math.min(h.time.length, inicio + horas); i++) {
    if (!buena(i)) continue;
    const ultima = ventanas[ventanas.length - 1];
    if (ultima && ultima.hasta === h.time[i - 1]) {
      ultima.hasta = h.time[i];
      ultima.horas++;
    } else ventanas.push({ desde: h.time[i], hasta: h.time[i], horas: 1 });
  }
  return ventanas.filter((v) => v.horas >= 2);
}
