# AgroControl Móvil — Guías 01 a 15

App Expo 58 + React Native + TypeScript. Adapta ParkFlow360 Mobile al proyecto:
**Cliente → Predio** y **Vehículo → Parcela** (relación 1:N por `predioId`).

Tiene dos zonas, a propósito separadas:

| Zona | Rutas | Dónde viven los datos |
|---|---|---|
| Práctica local | `/predios`, `/parcelas` | Memoria (reducer). Se reinician al cerrar la app |
| Sistema real | `/remoto/...` (exige sesión) | Spring Boot + PostgreSQL; copia de predios en SQLite |

## Qué guía está en qué archivo

| Guía | Archivos |
|---|---|
| 01–02 Componentes, props, estilos | `src/components/`, `src/theme/` |
| 03 Expo Router | `src/app/` (`_layout.tsx`, `[id].tsx`, `+not-found.tsx`) |
| 04 Formularios y validación | `src/domain/validaciones.ts`, `PredioForm.tsx`, `ParcelaForm.tsx` |
| 05–06 CRUD local 1:N | `src/state/agroReducer.ts`, `src/state/AgroContext.tsx` |
| 07 Capas y contratos | `src/domain/reglas.ts`, `src/domain/contratos.ts`, `src/hooks/` |
| 08 HTTP | `src/infra/http/apiClient.ts`, `errores.ts`, `src/app/diagnostico.tsx`, `src/infra/log/registro.ts` |
| 09–10 CRUD REST | `prediosApi.ts`, `parcelasApi.ts`, `adaptadores.ts`, `src/app/remoto/` |
| 11 JWT y SecureStore | `src/state/AuthContext.tsx`, `src/security/sesionStorage.ts`, `src/security/jwt.ts`, `src/app/remoto/_layout.tsx` |
| 12 Sin conexión | `src/offline/cache.ts`, `src/offline/politicaSync.ts`, `src/hooks/useConexion.ts`, `src/components/AvisoRed.tsx`, `src/app/remoto/offline/` |
| 13 Cámara y galería | `src/app/remoto/incidencias/[id].tsx`, `incidenciasApi.ts` |
| 14 Pruebas | `tests/` (Vitest) |
| 15 APK | `app.json`, `eas.json`, `.github/workflows/apk.yml` |

## Además de las guías

| Pantalla | Archivos |
|---|---|
| Inicio con **lo de hoy**: labores para hoy o atrasadas, problemas sin resolver, reportar con foto, lotes sin delinear y lo próximo (deslizar para actualizar) | `src/app/remoto/index.tsx`, `AccesoHoy` en `src/components/ui.tsx` |
| Mapa satelital (WebView + Leaflet dentro de la APK; las imágenes sí necesitan internet). Tocar un lote muestra m², ha y perímetro | `src/app/remoto/mapa/`, `src/infra/mapa/`, `scripts/empaquetar-leaflet.mjs` |
| **Delinear un lote** con el dedo (esquinas arrastrables, agregar en el medio, deshacer) o **caminando con GPS** (`expo-location`, un punto cada ≥ 5 m y precisión ≤ 25 m); guarda con `PUT /api/parcelas/{id}/geo`. Solo administrador y jefe de campo | `src/app/remoto/mapa/index.tsx`, `src/domain/formato.ts` (`agregarPorGps`, `seCruza`, `hectareas`) |
| **Reportar desde el mapa**: se toca el lugar del problema y la incidencia se crea con ese punto (`PUT /api/incidencias/{id}/ubicacion`) y la parcela que lo contiene | `src/app/remoto/mapa/index.tsx`, `src/app/remoto/incidencias/nueva.tsx` |
| **Mapa sin señal**: guarda el último mapa (`expo-file-system`) y baja las imágenes de los lotes (zoom 13–17, hasta 1500) a la caché del WebView; sin conexión usa `cacheMode` `LOAD_CACHE_ELSE_NETWORK`. Se borra al cerrar sesión | `src/offline/mapaGuardado.ts`, `src/infra/mapa/paginaMapa.ts` (`precargar`) |
| Labores: nombres y estados legibles, fecha dd/mm/aaaa, "Atrasada · N días", contadores, búsqueda y confirmación antes de marcar como hecha | `src/app/remoto/labores/`, `src/domain/formato.ts` |
| Clima, labores, insumos, maquinaria, personal y finanzas | `src/app/remoto/<módulo>/`, `src/infra/http/gestionApi.ts`, `src/domain/gestion.ts`, `src/models/gestion.ts` |
| **Rueda de navegación para una mano**: botón en la esquina del pulgar; mantener, deslizar hasta una sección (se ilumina y vibra) y soltar. Un toque la deja abierta para elegir con otro toque (también con TalkBack). Las 3 más usadas (Hoy, Mapa, Labores) quedan pegadas al pulgar; la mano se elige en *Todo*. No aparece en formularios ni al delinear | `src/components/navegacion/RuedaNavegacion.tsx`, `src/domain/rueda.ts`, `src/state/preferencias.ts` |
| *Todo*: todas las secciones agrupadas, la mano de la rueda y cerrar sesión | `src/app/remoto/todo.tsx`, `src/components/navegacion/secciones.ts` |
| Diseño: paisaje, tarjetas | `src/components/Paisaje.tsx`, `ui.tsx`, `src/theme/` |

**Fotos:** el `fetch` de Expo 58 no acepta `{ uri, name, type }` en `FormData`. Se envía un `File` de `expo-file-system` (`incidenciasApi.ts`).

## Verificar

```bash
npm install
npx tsc --noEmit
npx vitest run
npx expo lint
npx expo-doctor
```

La guía para la defensa oral (qué responder en las preguntas 06, 16, 20, 21, 22, 24 y 25 y dónde está el código) está en [`docs/DEFENSA.md`](docs/DEFENSA.md).

## Obtener la APK

- **GitHub Actions**: pestaña *Actions* → **APK Android** → *Run workflow*. Al terminar, la APK queda en *Artifacts* (`apk-agrocontrol`) junto con su SHA-256. Con una etiqueta `movil-v1.0.0` también se publica en *Releases*.
- El flujo corre `tsc`, `expo lint` y `vitest` antes de compilar: si algo falla, no se genera la APK.
- La APK no se guarda dentro del repositorio: es un binario que se regenera desde el código. Git no es un almacén de compilados.

## Compilar la APK en la PC (sin EAS)

```bash
npx expo prebuild -p android --clean
cd android
JAVA_HOME=/usr/lib/jvm/java-21-openjdk NODE_ENV=production ./gradlew assembleRelease
# app/build/outputs/apk/release/app-release.apk
adb install -r app/build/outputs/apk/release/app-release.apk
```

La APK abre sin Metro ni Expo Go. Va firmada con la clave de depuración: sirve para la defensa, no para Play Store.
`usesCleartextTraffic` está activado porque el backend de clase usa `http://`; en producción corresponde HTTPS.
En la nube: `eas build -p android --profile preview` (APK) o `production` (AAB).

## Abrir en Android Studio

La carpeta `android/` está en el repo: es un proyecto Gradle nativo normal.

1. `npm ci` dentro de `agrocontrol-mobile/` (Gradle lee `node_modules`).
2. Android Studio → **Open** → elegir `agrocontrol-mobile` (así se ve el código TypeScript de `src/` y el nativo de `android/`).
   Aceptar **Link Gradle project** sobre `android/settings.gradle` y esperar el *Gradle Sync*.
   La vista **Project** (no *Android*) muestra todas las carpetas.
3. Para probar en el emulador o el teléfono: en otra terminal `npx expo start`, y en Android Studio **Run ▶** (variante `debug`).
4. Para la APK sin Metro: **Build → Generate App Bundles or APKs → Build APK(s)** con la variante `release`
   (*Build Variants* → `app` → `release`). Sale en `android/app/build/outputs/apk/release/app-release.apk`.

Si se cambia `app.json` o se agrega un módulo nativo, regenerar con `npx expo prebuild -p android --clean`.

## Conectar con el backend

- Emulador: `http://10.0.2.2:8080` (valor por defecto).
- Teléfono real: `http://<IP-de-la-PC>:8080`, escrito en el login, con ambos en la misma red.
- Por cable USB, sin abrir el backend a la red: `adb reverse tcp:8080 tcp:8080` y en el login `http://localhost:8080`.
- El backend necesita la migración `V28` (columna `version` de predio y parcela).

Solo el rol ADMINISTRADOR modifica predios y parcelas: la app oculta los botones, pero quien lo impide es Spring Security.

## Sin conexión: qué hace y qué no

- Android avisa los cambios de red (`@react-native-community/netinfo`). Sin red aparece una franja en todas las pantallas privadas que lleva a **Sin conexión**.
- Sin conexión se **crean, editan y eliminan** predios. Cada cambio queda en una cola en SQLite con su propia `Idempotency-Key`. El backend (`IdempotenciaFilter`) procesa cada clave una sola vez, así que un reintento nunca duplica un registro.
- Al volver la red, la cola se envía sola. También se puede enviar con **Sincronizar**. Cada envío se reintenta hasta 3 veces con espera creciente (1 s, 2 s), pero solo si el fallo es transitorio: sin red, 408, 429 o 5xx.
- Un **409** (otro usuario cambió el predio) no se fuerza ni se reintenta: queda pendiente, con el motivo y el número de intentos visibles, hasta que una persona lo descarte.
- Una baja comprueba antes la versión del servidor: si alguien editó el predio, no se borra.
- Parcelas e incidencias necesitan conexión (decisión de alcance).

## Límites conocidos

- No hay refresh token porque el backend no lo emite. La app lee el `exp` del JWT para cerrar la sesión a tiempo y avisar (también al volver del segundo plano). Quien valida el token es siempre el servidor (401).
- Las imágenes del mapa sin señal viven en la caché del WebView: Android puede vaciarla si el teléfono se queda sin espacio. Conviene volver a tocar *Guardar mapa sin señal* antes de salir al campo.
- Delinear caminando usa el GPS del teléfono solo con la app abierta (sin ubicación en segundo plano). En el campo el GPS de un celular tiene unos 3 a 10 m de error: conviene revisar el borde con el dedo antes de guardar.
- La app está fija en vertical (`orientation: portrait`): es de uso en campo, con una mano. El texto respeta el tamaño de letra del sistema; solo la barra inferior (1,3×) y el título grande (1,5×) tienen tope para no desbordarse.
- `usesCleartextTraffic` está activo porque el backend de clase usa `http://` en la red local. En producción corresponde HTTPS y desactivarlo.
