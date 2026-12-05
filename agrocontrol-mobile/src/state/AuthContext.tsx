import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { configurarConexion, conJson, limpiarUrl, pedir } from "../infra/http/apiClient";
import { ApiError } from "../infra/http/errores";
import { registrarError } from "../infra/log/registro";
import { borrarDatosLocales } from "../offline/cache";
import { borrarMapa } from "../offline/mapaGuardado";
import { estaVencido, msHastaVencer } from "../security/jwt";
import { sesionStorage, type Sesion } from "../security/sesionStorage";

type LoginDto = Omit<Sesion, "url"> & { debeCambiarPassword: boolean };

type Valor = {
  sesion: Sesion | null;
  cargando: boolean; // true mientras se lee SecureStore al abrir la app
  aviso: string | null;
  esAdmin: boolean; // solo decide qué botones se ven; quien protege es el backend
  entrar: (url: string, email: string, password: string) => Promise<void>;
  salir: () => Promise<void>;
};

const AuthContext = createContext<Valor | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);

  // El servidor respondió 401 (token vencido o inválido) o el token llegó a su exp: se borra el token
  // y las rutas privadas mandan al login. No hay refresh token: el backend no lo emite (decisión documentada).
  const expirar = useCallback(() => {
    configurarConexion({ token: null });
    setSesion(null);
    setAviso("Su sesión venció. Inicie sesión de nuevo.");
    // La sesión ya quedó cerrada en memoria; si además falla el borrado en el Keystore, se registra (no se oculta)
    // y al abrir de nuevo la app el token vencido se detecta y se descarta igual.
    void sesionStorage.borrar().catch((e: unknown) => registrarError("borrar sesión vencida", e));
  }, []);

  useEffect(() => {
    sesionStorage
      .leer()
      .then((guardada) => {
        if (!guardada) return;
        configurarConexion({ url: guardada.url, alExpirar: expirar });
        if (estaVencido(guardada.token)) return expirar(); // no se entra con un token que ya venció
        configurarConexion({ token: guardada.token });
        setSesion(guardada);
      })
      .catch((e: unknown) => {
        // Almacén ilegible o dato dañado: se registra el motivo, se avisa y se pide iniciar sesión otra vez.
        registrarError("leer sesión guardada", e);
        setAviso("No se pudo recuperar la sesión guardada. Inicie sesión de nuevo.");
        void sesionStorage.borrar().catch((otro: unknown) => registrarError("borrar sesión dañada", otro));
      })
      .finally(() => setCargando(false));
  }, [expirar]);

  // Cierre proactivo al llegar el exp del JWT (con la app abierta) y al volver del segundo plano,
  // donde los temporizadores de Android pueden no haberse ejecutado. El servidor igual rechaza con 401.
  useEffect(() => {
    if (!sesion) return;
    const espera = msHastaVencer(sesion.token);
    const reloj = espera === null ? null : setTimeout(expirar, Math.min(espera, 2_147_483_647));
    const suscripcion = AppState.addEventListener("change", (estado) => {
      if (estado === "active" && estaVencido(sesion.token)) expirar();
    });
    return () => {
      if (reloj) clearTimeout(reloj);
      suscripcion.remove();
    };
  }, [sesion, expirar]);

  const entrar = async (urlEscrita: string, email: string, password: string) => {
    const url = limpiarUrl(urlEscrita);
    configurarConexion({ url, token: null, alExpirar: expirar });
    const dto = await pedir<LoginDto>("/api/auth/login", conJson("POST", { email: email.trim(), password }));
    if (dto.debeCambiarPassword) throw new ApiError(0, "Cambie su contraseña en la web antes de usar la app.");
    // Otro usuario u otro servidor: no debe ver ni sincronizar los datos guardados del anterior
    const clave = `${url}#${dto.usuarioId}`;
    if ((await sesionStorage.leerUltimoUsuario()) !== clave) { await borrarDatosLocales(); borrarMapa(); }
    await sesionStorage.guardarUltimoUsuario(clave);
    const nueva: Sesion = { token: dto.token, usuarioId: dto.usuarioId, nombreCompleto: dto.nombreCompleto, rol: dto.rol, url };
    await sesionStorage.guardar(nueva);
    configurarConexion({ token: nueva.token });
    setAviso(null);
    setSesion(nueva);
  };

  const salir = async () => {
    await sesionStorage.borrar();
    configurarConexion({ token: null });
    setAviso(null);
    setSesion(null);
    await borrarDatosLocales();
    borrarMapa();
  };

  return (
    <AuthContext.Provider value={{ sesion, cargando, aviso, esAdmin: sesion?.rol === "ADMINISTRADOR", entrar, salir }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): Valor {
  const valor = useContext(AuthContext);
  if (!valor) throw new Error("useAuth necesita AuthProvider");
  return valor;
}
