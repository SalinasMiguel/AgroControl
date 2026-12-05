import { useMemo, useState } from 'react';
import FechaAccionPanel from '../../../components/common/FechaAccionPanel';
import PageHeading from '../../../components/common/PageHeading';
import StatsGrid from '../../../components/common/StatsGrid';
import ExportarBotones from '../../../components/ui/ExportarBotones';
import Pagination from '../../../components/ui/Pagination';
import SearchInput from '../../../components/ui/SearchInput';
import SelectFilter from '../../../components/ui/SelectFilter';
import MotivoDialog from '../../../components/ui/MotivoDialog';
import { useCarga } from '../../../hooks/useCarga';
import { usePaginacion } from '../../../hooks/usePaginacion';
import { coincideBusqueda } from '../../../shared/utils/texto';
import { formatFecha, hoyISO } from '../../../utils/formato';
import { laborPendiente } from '../../../shared/utils/estados';
import { useAuth } from '../../auth/context/useAuth';
import type { Campana } from '../../campanas/models/Campana';
import { campanaService } from '../../campanas/services/campanaService';
import { etiquetaCampana, nombreCultivo } from '../../campanas/utils/etiquetas';
import { cultivoService } from '../../cultivos/services/cultivoService';
import type { Insumo } from '../../insumos/models/Insumo';
import { insumoService } from '../../insumos/services/insumoService';
import { parcelaService } from '../../parcelas/services/parcelaService';
import { predioService } from '../../predios/services/predioService';
import type { RolCatalogo } from '../../usuarios/models/Rol';
import type { Usuario } from '../../usuarios/models/Usuario';
import { rolService } from '../../usuarios/services/rolService';
import { usuarioService } from '../../usuarios/services/usuarioService';
import AsignarPanel from '../components/AsignarPanel';
import BitacoraLaborPanel from '../../bitacora/components/BitacoraLaborPanel';
import ConsumosPanel from '../components/ConsumosPanel';
import OrdenPanel from '../../almacen/OrdenPanel';
import RecetasPanel from '../../almacen/RecetasPanel';
import LaborForm from '../components/LaborForm';
import LaborSemana from '../components/LaborSemana';
import LaborTable from '../components/LaborTable';
import type { AsignacionLabor, Labor } from '../models/Labor';
import { laborService } from '../services/laborService';
import Button from '../../../components/ui/Button';
import EmptyState from '../../../components/ui/EmptyState';
import { nombreLabor } from '../models/Labor';

// Para el operario el backend ya devuelve solo sus labores asignadas (RN-05);
// las asignaciones y los roles solo se piden si el rol planifica.
const cargarDatos = (planifica: boolean) => async (signal: AbortSignal) => {
  const [labores, campanas, predios, parcelas, cultivos, insumos, usuarios, roles, asignaciones] = await Promise.all([
    laborService.listar(signal),
    campanaService.listar(signal),
    predioService.listar(signal),
    parcelaService.listar(signal),
    cultivoService.listar(signal),
    insumoService.listar(signal),
    planifica ? usuarioService.listar(signal) : Promise.resolve<Usuario[]>([]),
    planifica ? rolService.listar(signal) : Promise.resolve<RolCatalogo[]>([]),
    planifica ? laborService.listarAsignaciones(signal) : Promise.resolve<AsignacionLabor[]>([]),
  ]);
  return { labores, campanas, insumos, usuarios, roles, asignaciones, catalogos: { predios, parcelas, cultivos } };
};

const OPCIONES_ESTADO = [
  { value: '', label: 'Todos' },
  { value: 'ATRASADA', label: 'Atrasadas' },
  { value: 'PLANIFICADA', label: 'Planificada' },
  { value: 'ASIGNADA', label: 'Asignada' },
  { value: 'EN_CURSO', label: 'En curso' },
  { value: 'EJECUTADA', label: 'Ejecutada' },
  { value: 'CANCELADA', label: 'Cancelada' },
];

const AVISO_INSUMOS = 'Los insumos ya registrados no vuelven al almacén; anúlelos por separado';

export default function LaboresPage() {
  const { sesion, puede } = useAuth();
  const esOperario = sesion?.rol === 'OPERARIO';
  const puedePlanificar = puede('labores.planificar');
  const puedeEjecutar = puede('labores.ejecutar');
  const puedeAnotar = puede('bitacora.registrar');

  const { datos, setDatos, loading, error, recargar } = useCarga(cargarDatos(puedePlanificar), {
    labores: [] as Labor[],
    campanas: [] as Campana[],
    insumos: [] as Insumo[],
    usuarios: [] as Usuario[],
    roles: [] as RolCatalogo[],
    asignaciones: [] as AsignacionLabor[],
    catalogos: { predios: [], parcelas: [], cultivos: [] },
  }, undefined, 'labores');
  const { labores, campanas, insumos, usuarios, roles, asignaciones, catalogos } = datos;
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [filtroCampana, setFiltroCampana] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [vista, setVista] = useState<'tabla' | 'semana'>('tabla');
  const [ejecutando, setEjecutando] = useState<Labor | null>(null);
  const [conInsumos, setConInsumos] = useState<Labor | null>(null);
  const [asignando, setAsignando] = useState<Labor | null>(null);
  const [conBitacora, setConBitacora] = useState<Labor | null>(null);
  const [conOrden, setConOrden] = useState<Labor | null>(null);
  const [verRecetas, setVerRecetas] = useState(false);
  const [editando, setEditando] = useState<Labor | null>(null);
  const [dialogo, setDialogo] = useState<{ accion: 'cancelar' | 'reabrir'; labor: Labor } | null>(null);

  const rolOperarioId = roles.find((rol) => rol.nombre === 'OPERARIO')?.id;
  const asignadosPorLabor = useMemo(() => {
    const nombres = new Map(usuarios.map((usuario) => [usuario.id, usuario.nombreCompleto]));
    const mapa = new Map<number, string[]>();
    asignaciones.forEach((asignacion) => {
      const lista = mapa.get(asignacion.laborId) ?? [];
      lista.push(nombres.get(asignacion.usuarioId) ?? `Usuario ${asignacion.usuarioId}`);
      mapa.set(asignacion.laborId, lista);
    });
    return mapa;
  }, [usuarios, asignaciones]);

  const operariosDisponibles = (labor: Labor) =>
    usuarios.filter(
      (usuario) =>
        usuario.rolId === rolOperarioId &&
        usuario.estado === 'ACTIVO' &&
        !asignaciones.some((a) => a.laborId === labor.id && a.usuarioId === usuario.id),
    );

  const cultivoDe = (labor: Labor) => {
    const campana = campanas.find((item) => item.id === labor.campanaId);
    return campana && nombreCultivo(campana.cultivoId, catalogos);
  };
  const nombreCampana = (labor: Labor) => {
    const campana = campanas.find((item) => item.id === labor.campanaId);
    return campana ? etiquetaCampana(campana, catalogos) : `Campaña ${labor.campanaId}`;
  };
  const operarios = (labor: Labor) => asignadosPorLabor.get(labor.id)?.join(', ') ?? '';
  const hoy = hoyISO();
  const visibles = labores.filter((labor) =>
    (!filtroCampana || labor.campanaId === Number(filtroCampana))
    && (filtroEstado === 'ATRASADA' ? laborPendiente(labor) && labor.fechaPlan < hoy : !filtroEstado || labor.estado === filtroEstado)
    && coincideBusqueda(busqueda, nombreLabor(labor.tipo), nombreCampana(labor), operarios(labor)));
  const { pagina, props: paginacion } = usePaginacion(visibles, `${filtroCampana}|${filtroEstado}|${busqueda}`);
  const pendientes = visibles.filter(laborPendiente).length;
  const [accionError, setAccionError] = useState('');

  const reemplazar = (actualizada: Labor) =>
    setDatos((prev) => ({
      ...prev,
      labores: prev.labores.map((item) => (item.id === actualizada.id ? actualizada : item)),
    }));

  const confirmarDialogo = async (motivo: string) => {
    if (!dialogo) return;
    const { accion, labor } = dialogo;
    reemplazar(await (accion === 'cancelar' ? laborService.cancelar(labor.id, motivo) : laborService.reabrir(labor.id, motivo)));
    setDialogo(null);
  };

  const iniciar = async (labor: Labor) => {
    setAccionError('');
    try {
      reemplazar(await laborService.iniciar(labor.id));
    } catch (err) {
      setAccionError(err instanceof Error ? err.message : 'No se pudo iniciar la labor');
    }
  };

  const abrirPanel = (panel: 'ejecutar' | 'insumos' | 'asignar' | 'bitacora' | 'orden', labor: Labor) => {
    setConOrden(panel === 'orden' ? labor : null);
    setEjecutando(panel === 'ejecutar' ? labor : null);
    setConInsumos(panel === 'insumos' ? labor : null);
    setAsignando(panel === 'asignar' ? labor : null);
    setConBitacora(panel === 'bitacora' ? labor : null);
  };

  return (
    <section className="feature-page">
      <PageHeading
        eyebrow={esOperario ? 'MI AGENDA DE CAMPO' : 'TRABAJO DE CAMPO'}
        titulo={esOperario ? 'Mis labores' : 'Labores'}
        descripcion={
          esOperario
            ? 'Labores que el jefe de campo le asignó: márquelas como ejecutadas y registre los insumos que usó.'
            : puedePlanificar
              ? 'Planifique labores por campaña, asigne operarios y controle los insumos consumidos.'
              : puedeAnotar
                ? 'Tareas planificadas y ejecutadas en cada campaña. Puede dejar observaciones en la bitácora de cada labor.'
                : 'Tareas planificadas y ejecutadas en cada campaña (solo lectura para su rol).'
        }
        accion={
          puedePlanificar ? (
            <div className="table-actions">
              <Button variant="secondary" type="button" onClick={() => setVerRecetas((prev) => !prev)}>Recetas</Button>
              <Button type="button" onClick={() => setMostrarFormulario((prev) => !prev)}>
                {mostrarFormulario ? 'Cerrar formulario' : '+ Nueva labor'}
              </Button>
            </div>
          ) : undefined
        }
      />

      {puedePlanificar && mostrarFormulario && (
        <LaborForm
          campanas={campanas}
          catalogos={catalogos}
          insumos={insumos}
          onGuardado={(nueva) => setDatos((prev) => ({ ...prev, labores: [nueva, ...prev.labores] }))}
        />
      )}

      {editando && (
        <LaborForm
          key={editando.id}
          campanas={campanas}
          catalogos={catalogos}
          insumos={insumos}
          labor={editando}
          onGuardado={(actualizada) => {
            reemplazar(actualizada);
            setEditando(null);
          }}
          onCerrar={() => setEditando(null)}
        />
      )}

      {asignando && (
        <AsignarPanel
          key={asignando.id}
          labor={asignando}
          disponibles={operariosDisponibles(asignando)}
          onAsignado={(nueva) => {
            setDatos((prev) => ({ ...prev, asignaciones: [...prev.asignaciones, nueva] }));
            recargar();
          }}
          onCerrar={() => setAsignando(null)}
        />
      )}

      {ejecutando && (
        <FechaAccionPanel
          key={ejecutando.id}
          titulo={`Ejecutar ${nombreLabor(ejecutando.tipo).toLowerCase()} (labor #${ejecutando.id})`}
          etiqueta="Fecha de ejecución"
          textoBoton="Marcar como ejecutada"
          onCancelar={() => setEjecutando(null)}
          onConfirmar={async (fecha) => {
            reemplazar(await laborService.ejecutar(ejecutando.id, fecha));
            setEjecutando(null);
          }}
        />
      )}

      {verRecetas && <RecetasPanel insumos={insumos} onCerrar={() => setVerRecetas(false)} />}

      {conOrden && (
        <OrdenPanel
          key={conOrden.id}
          laborId={conOrden.id}
          puedeEditar={puedePlanificar}
          puedeEjecutar={puedeEjecutar}
          nombreUsuario={sesion?.nombreCompleto ?? ''}
          onCambio={recargar}
          onCerrar={() => setConOrden(null)}
        />
      )}

      {conInsumos && (
        <ConsumosPanel
          labor={conInsumos}
          insumos={insumos}
          cultivo={cultivoDe(conInsumos)}
          puedeRegistrar={puedeEjecutar}
          puedeAnular={puede('consumos.anular')}
          onConsumoRegistrado={recargar}
          onCerrar={() => setConInsumos(null)}
        />
      )}

      {conBitacora && (
        <BitacoraLaborPanel
          key={conBitacora.id}
          labor={conBitacora}
          puedeRegistrar={puedeAnotar}
          onCerrar={() => setConBitacora(null)}
        />
      )}

      {accionError && <div className="form-error">{accionError}</div>}

      {loading && <div className="state-card">Cargando labores...</div>}
      {!loading && error && <div className="state-card error">{error}</div>}
      {!loading && !error && (
        <>
          <StatsGrid
            stats={[
              { etiqueta: esOperario ? 'Asignadas a mí' : 'Labores', valor: visibles.length },
              { etiqueta: 'Pendientes', valor: pendientes },
              { etiqueta: 'En curso', valor: visibles.filter((labor) => labor.estado === 'EN_CURSO').length },
              { etiqueta: 'Ejecutadas', valor: visibles.filter((labor) => labor.estado === 'EJECUTADA').length },
            ]}
          />
          <div className="filter-bar">
            <SearchInput label="Buscar" value={busqueda} onChange={setBusqueda} placeholder="Tipo, parcela u operario" />
            <div className="filter-field">
              <label htmlFor="filtro-campana">Campaña</label>
              <select id="filtro-campana" value={filtroCampana} onChange={(e) => setFiltroCampana(e.target.value)}>
                <option value="">Todas</option>
                {campanas.map((campana) => (
                  <option key={campana.id} value={campana.id}>{etiquetaCampana(campana, catalogos)}</option>
                ))}
              </select>
            </div>
            <SelectFilter label="Estado" value={filtroEstado} onChange={setFiltroEstado} options={OPCIONES_ESTADO} />
            <div className="chips" role="group" aria-label="Vista">
              <button type="button" className={`chip${vista === 'tabla' ? ' chip--activo' : ''}`} onClick={() => setVista('tabla')}>Tabla</button>
              <button type="button" className={`chip${vista === 'semana' ? ' chip--activo' : ''}`} onClick={() => setVista('semana')}>Semana</button>
            </div>
            <ExportarBotones
              titulo="Labores"
              filas={visibles}
              columnas={[
                { titulo: 'Tipo', valor: (l) => nombreLabor(l.tipo) },
                { titulo: 'Campaña', valor: nombreCampana },
                { titulo: 'Fecha plan', valor: (l) => formatFecha(l.fechaPlan) },
                { titulo: 'Ejecución', valor: (l) => formatFecha(l.fechaEjecucion) },
                { titulo: 'Operarios', valor: operarios },
                { titulo: 'Estado', valor: (l) => l.estado.replace(/_/g, ' ') },
              ]}
            />
          </div>
          {esOperario && labores.length === 0 ? (
            <EmptyState title="Todavía no tiene labores asignadas." />
          ) : vista === 'semana' ? (
            <LaborSemana labores={visibles} detalle={nombreCampana} />
          ) : (
            <>
            <LaborTable
              labores={pagina.items}
              campanas={campanas}
              catalogos={catalogos}
              asignados={puedePlanificar ? asignadosPorLabor : undefined}
              onEditar={puedePlanificar ? setEditando : undefined}
              onCancelar={puedePlanificar ? (labor) => setDialogo({ accion: 'cancelar', labor }) : undefined}
              onReabrir={puedePlanificar ? (labor) => setDialogo({ accion: 'reabrir', labor }) : undefined}
              onAsignar={puedePlanificar ? (labor) => abrirPanel('asignar', labor) : undefined}
              onIniciar={puedeEjecutar ? iniciar : undefined}
              onEjecutar={puedeEjecutar ? (labor) => abrirPanel('ejecutar', labor) : undefined}
              onInsumos={(labor) => abrirPanel('insumos', labor)}
              onBitacora={(labor) => abrirPanel('bitacora', labor)}
              onOrden={(labor) => abrirPanel('orden', labor)}
            />
            <Pagination {...paginacion} />
            </>
          )}
        </>
      )}

      <MotivoDialog
        key={dialogo?.accion ?? 'cerrado'}
        open={dialogo !== null}
        title={dialogo?.accion === 'reabrir' ? 'Reabrir labor' : 'Cancelar labor'}
        confirmLabel={dialogo?.accion === 'reabrir' ? 'Reabrir' : 'Cancelar labor'}
        aviso={dialogo?.accion === 'cancelar' ? AVISO_INSUMOS : undefined}
        onConfirm={confirmarDialogo}
        onCancel={() => setDialogo(null)}
      />
    </section>
  );
}
