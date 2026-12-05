// Espejo de las respuestas del backend. Solo los campos que usa la app.
export type Punto = [number, number]; // [latitud, longitud]
export type ParcelaGeo = Readonly<{ id: number; codigo: string; predio: string; areaHa: number | null; latitud: number | null; longitud: number | null; contorno: Punto[] | null; cultivo: string | null }>;
export type IncidenciaGeo = Readonly<{ id: number; tipo: string; estado: string; descripcion: string; latitud: number; longitud: number }>;
export type Mapa = Readonly<{ parcelas: readonly ParcelaGeo[]; incidencias: readonly IncidenciaGeo[] }>;

export type Insumo = Readonly<{ id: number; nombre: string; unidadMedida: string; stockActual: number; categoria: string; stockMinimo: number | null; porAgotarse: boolean }>;
export type Maquina = Readonly<{ id: number; nombre: string; tipo: string; marca: string | null; modelo: string | null; horometro: number; horasParaMantenimiento: number; estadoMantenimiento: "OK" | "PRONTO" | "VENCIDO" }>;
export type Trabajador = Readonly<{ id: number; nombre: string; tarifaDiaBs: number; activo: boolean; porPagarBs: number; motivoInactividad?: string | null }>;
export type Contratista = Readonly<{ id: number; nombre: string; servicio: string | null; totalBs: number; saldoBs: number }>;
export type PorPagar = Readonly<{ cuentasBs: number; vencidoBs: number; contratistasBs: number; jornalesBs: number; totalBs: number }>;
export type FilaComparativo = Readonly<{ campanaId: number; campana: string; estado: string; costoTotalBs: number; costoPorHaBs: number | null; rendimientoTPorHa: number | null; margenBs: number | null }>;

export type PronosticoHoras = Readonly<{ time: string[]; temperature_2m: number[]; relative_humidity_2m: number[]; precipitation_probability: number[]; precipitation: number[]; wind_speed_10m: number[]; wind_gusts_10m: number[] }>;
export type Pronostico = Readonly<{ hourly: PronosticoHoras; daily: Readonly<{ time: string[]; precipitation_sum: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] }> }>;
