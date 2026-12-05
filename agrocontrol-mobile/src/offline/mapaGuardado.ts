import { File, Paths } from "expo-file-system";
import { registrarError } from "../infra/log/registro";
import type { Mapa } from "../models/gestion";

// Último mapa que llegó del servidor, para ver los lotes en el campo sin señal.
// Las imágenes satelitales las guarda la caché del WebView (ver "Guardar mapa sin señal" en la pantalla Mapa).
const archivo = () => new File(Paths.document, "mapa-guardado.json");

export async function guardarMapa(mapa: Mapa): Promise<void> {
  try {
    await archivo().write(JSON.stringify({ fecha: new Date().toISOString(), mapa }));
  } catch (e) {
    registrarError("guardar el mapa para usarlo sin señal", e);
  }
}

export async function leerMapa(): Promise<{ fecha: string; mapa: Mapa } | null> {
  try {
    const f = archivo();
    if (!f.exists) return null;
    const dato = JSON.parse(await f.text()) as { fecha?: unknown; mapa?: Mapa };
    return typeof dato.fecha === "string" && dato.mapa && Array.isArray(dato.mapa.parcelas) ? { fecha: dato.fecha, mapa: dato.mapa } : null;
  } catch (e) {
    registrarError("leer el mapa guardado", e);
    return null;
  }
}

// Al cerrar sesión: los lotes de una empresa no quedan en el teléfono para el siguiente usuario.
export function borrarMapa(): void {
  try {
    const f = archivo();
    if (f.exists) f.delete();
  } catch (e) {
    registrarError("borrar el mapa guardado", e);
  }
}
