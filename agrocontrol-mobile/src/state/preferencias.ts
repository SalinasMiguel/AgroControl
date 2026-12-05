import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import type { Mano } from "../domain/rueda";
import { registrarError } from "../infra/log/registro";

// Preferencias de la rueda de navegación. Se guardan en el teléfono (no son datos del campo).
//   mano:   de qué lado va el botón (se elige en "Todo")
//   vista:  ya se mostró el aviso "mantenga y deslice"
//   oculta: una pantalla pide esconder el botón mientras lo tapa (por ejemplo, el mapa al delinear)
type Estado = { mano: Mano; vista: boolean; oculta: boolean };
let estado: Estado = { mano: "derecha", vista: true, oculta: false };
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((o) => o());

const fijar = (cambio: Partial<Estado>) => { estado = { ...estado, ...cambio }; avisar(); };

void (async () => {
  try {
    const [mano, vista] = await Promise.all([SecureStore.getItemAsync("rueda.mano"), SecureStore.getItemAsync("rueda.vista")]);
    fijar({ mano: mano === "izquierda" ? "izquierda" : "derecha", vista: vista === "1" });
  } catch (e) {
    registrarError("leer las preferencias de la rueda", e);
  }
})();

export const preferencias = {
  elegirMano(mano: Mano) {
    fijar({ mano });
    void SecureStore.setItemAsync("rueda.mano", mano).catch((e: unknown) => registrarError("guardar la mano de la rueda", e));
  },
  marcarVista() {
    if (estado.vista) return;
    fijar({ vista: true });
    void SecureStore.setItemAsync("rueda.vista", "1").catch((e: unknown) => registrarError("guardar el aviso de la rueda", e));
  },
  mostrarAyuda() { fijar({ vista: false }); },
  ocultarRueda(oculta: boolean) { if (estado.oculta !== oculta) fijar({ oculta }); },
};

export function usePreferencias(): Estado {
  return useSyncExternalStore((o) => { oyentes.add(o); return () => oyentes.delete(o); }, () => estado);
}
