import { useState } from 'react';
import PageHeading from '../../../components/common/PageHeading';
import StatsGrid from '../../../components/common/StatsGrid';
import ExportarBotones from '../../../components/ui/ExportarBotones';
import SearchInput from '../../../components/ui/SearchInput';
import { coincideBusqueda } from '../../../shared/utils/texto';
import StatusBadge from '../../../components/ui/StatusBadge';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import Modal from '../../../components/ui/Modal';
import MotivoDialog from '../../../components/ui/MotivoDialog';
import { MAX_MOTIVO_INACTIVIDAD, MOTIVOS_INACTIVIDAD } from '../../../shared/utils/motivosInactividad';
import { useCarga } from '../../../hooks/useCarga';
import { formatFecha } from '../../../utils/formato';
import type { Rol } from '../../auth/models/Sesion';
import { useSesion } from '../../auth/context/useAuth';
import { NOMBRE_ROL } from '../../auth/permisos';
import ClaveTemporalDialog from '../components/ClaveTemporalDialog';
import UsuarioForm from '../components/UsuarioForm';
import type { RolCatalogo } from '../models/Rol';
import type { Usuario } from '../models/Usuario';
import { rolService } from '../services/rolService';
import { usuarioService } from '../services/usuarioService';
import Button from '../../../components/ui/Button';

type Accion = 'activar' | 'restablecer';

const TEXTO_ACCION: Record<Accion, { titulo: string; mensaje: (nombre: string) => string; boton: string; enCurso: string }> = {
  activar: {
    titulo: 'Activar usuario',
    mensaje: (nombre) => `${nombre} podrá volver a entrar.`,
    boton: 'Activar',
    enCurso: 'Activando...',
  },
  restablecer: {
    titulo: 'Restablecer contraseña',
    mensaje: (nombre) => `Se generará una contraseña temporal para ${nombre} y su sesión abierta se cerrará.`,
    boton: 'Restablecer',
    enCurso: 'Restableciendo...',
  },
};

const cargarDatos = async (signal: AbortSignal) => {
  const [usuarios, roles] = await Promise.all([usuarioService.listar(signal), rolService.listar(signal)]);
  return { usuarios, roles };
};

// Solo el administrador llega aquí (RequireSeccion + 403 del backend en POST /usuarios).
export default function UsuariosPage() {
  const { datos, setDatos, loading, error } = useCarga(cargarDatos, {
    usuarios: [] as Usuario[],
    roles: [] as RolCatalogo[],
  }, undefined, 'usuarios');
  const { usuarios, roles } = datos;
  const sesion = useSesion();
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [editando, setEditando] = useState<Usuario | null>(null);
  const [pendiente, setPendiente] = useState<{ accion: Accion; usuario: Usuario } | null>(null);
  const [desactivando, setDesactivando] = useState<Usuario | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [errorAccion, setErrorAccion] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [temporal, setTemporal] = useState<{ clave: string; nombre: string } | null>(null);

  const reemplazar = (actualizado: Usuario) =>
    setDatos((prev) => ({
      ...prev,
      usuarios: prev.usuarios.map((usuario) => (usuario.id === actualizado.id ? actualizado : usuario)),
    }));

  const confirmar = async () => {
    if (!pendiente) return;
    const { accion, usuario } = pendiente;
    try {
      setProcesando(true);
      setErrorAccion('');
      if (accion === 'restablecer') {
        const { passwordTemporal } = await usuarioService.restablecer(usuario.id);
        setTemporal({ clave: passwordTemporal, nombre: usuario.nombreCompleto });
      } else {
        reemplazar(await usuarioService.activar(usuario.id));
      }
    } catch (err) {
      setErrorAccion(err instanceof Error ? err.message : 'No se pudo completar la acción');
    } finally {
      setProcesando(false);
      setPendiente(null);
    }
  };

  const nombreRol = (rolId: number) => {
    const nombre = roles.find((rol) => rol.id === rolId)?.nombre;
    return nombre ? (NOMBRE_ROL[nombre as Rol] ?? nombre) : `Rol ${rolId}`;
  };
  const activos = usuarios.filter((usuario) => usuario.estado === 'ACTIVO').length;
  const visibles = usuarios.filter((usuario) => coincideBusqueda(busqueda, usuario.nombreCompleto, usuario.email, nombreRol(usuario.rolId)));

  return (
    <section className="feature-page">
      <PageHeading
        eyebrow="ADMINISTRACIÓN"
        titulo="Usuarios"
        descripcion="Cuentas del sistema y el rol que define qué ve y qué puede hacer cada una."
        accion={
          <Button type="button" onClick={() => setMostrarFormulario((prev) => !prev)}>
            {mostrarFormulario ? 'Cerrar formulario' : '+ Nuevo usuario'}
          </Button>
        }
      />

      {mostrarFormulario && (
        <UsuarioForm
          roles={roles}
          onGuardado={(nuevo) => setDatos((prev) => ({ ...prev, usuarios: [...prev.usuarios, nuevo] }))}
        />
      )}

      {errorAccion && <div className="form-error" role="alert">{errorAccion}</div>}
      {loading && <div className="state-card">Cargando usuarios...</div>}
      {!loading && error && <div className="state-card error">{error}</div>}
      {!loading && !error && (
        <>
          <StatsGrid
            stats={[
              { etiqueta: 'Usuarios', valor: usuarios.length },
              { etiqueta: 'Activos', valor: activos },
              { etiqueta: 'Roles', valor: roles.length },
            ]}
          />
          <div className="filter-bar">
            <SearchInput label="Buscar usuario" value={busqueda} onChange={setBusqueda} placeholder="Nombre, email o rol" />
            <ExportarBotones
              titulo="Usuarios"
              filas={visibles}
              columnas={[
                { titulo: 'Nombre', valor: (u) => u.nombreCompleto },
                { titulo: 'Email', valor: (u) => u.email },
                { titulo: 'Rol', valor: (u) => nombreRol(u.rolId) },
                { titulo: 'Alta', valor: (u) => formatFecha(u.creadoEn) },
                { titulo: 'Estado', valor: (u) => u.estado },
                { titulo: 'Motivo', valor: (u) => u.motivoInactividad ?? '' },
              ]}
            />
          </div>
          <div className="table-card">
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr><th>Nombre</th><th>Email</th><th>Rol</th><th>Alta</th><th>Estado</th><th>Acciones</th></tr>
                </thead>
                <tbody>
                  {visibles.map((usuario) => (
                    <tr key={usuario.id}>
                      <td>{usuario.nombreCompleto}</td>
                      <td>{usuario.email}</td>
                      <td>{nombreRol(usuario.rolId)}</td>
                      <td>{formatFecha(usuario.creadoEn)}</td>
                      <td>
                        <StatusBadge estado={usuario.estado} />
                        {usuario.estado === 'INACTIVO' && <small className="celda-nota muted">{usuario.motivoInactividad ?? 'Sin motivo anotado'}</small>}
                      </td>
                      <td>
                        <div className="table-actions">
                          <Button variant="secondary" type="button" onClick={() => setEditando(usuario)}>
                            Editar
                          </Button>
                          {usuario.estado === 'INACTIVO' ? (
                            <Button variant="secondary"
                              type="button"
                              onClick={() => setPendiente({ accion: 'activar', usuario })}
                            >
                              Activar
                            </Button>
                          ) : (
                            usuario.id !== sesion.usuarioId && (
                              <Button variant="secondary"
                                type="button"
                                onClick={() => setDesactivando(usuario)}
                              >
                                Desactivar
                              </Button>
                            )
                          )}
                          <Button variant="secondary"
                            type="button"
                            onClick={() => setPendiente({ accion: 'restablecer', usuario })}
                          >
                            Restablecer clave
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <Modal open={editando !== null} title="Editar usuario" onClose={() => setEditando(null)}>
        {editando && (
          <UsuarioForm
            key={editando.id}
            roles={roles}
            usuario={editando}
            onGuardado={(actualizado) => {
              reemplazar(actualizado);
              setEditando(null);
            }}
            onCerrar={() => setEditando(null)}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={pendiente !== null}
        title={pendiente ? TEXTO_ACCION[pendiente.accion].titulo : ''}
        message={pendiente ? TEXTO_ACCION[pendiente.accion].mensaje(pendiente.usuario.nombreCompleto) : ''}
        confirmLabel={pendiente ? TEXTO_ACCION[pendiente.accion].boton : undefined}
        loadingLabel={pendiente ? TEXTO_ACCION[pendiente.accion].enCurso : undefined}
        loading={procesando}
        onConfirm={() => void confirmar()}
        onCancel={() => setPendiente(null)}
      />

      <MotivoDialog
        open={desactivando !== null}
        title="Desactivar usuario"
        confirmLabel="Desactivar"
        aviso={`${desactivando?.nombreCompleto ?? ''} ya no podrá entrar y su sesión abierta se cerrará. El motivo solo lo ven los administradores.`}
        sugeridos={MOTIVOS_INACTIVIDAD}
        maxLength={MAX_MOTIVO_INACTIVIDAD}
        onConfirm={async (motivo) => {
          if (!desactivando) return;
          reemplazar(await usuarioService.desactivar(desactivando.id, motivo));
          setDesactivando(null);
        }}
        onCancel={() => setDesactivando(null)}
      />

      <ClaveTemporalDialog
        clave={temporal?.clave ?? null}
        nombre={temporal?.nombre ?? ''}
        onCerrar={() => setTemporal(null)}
      />
    </section>
  );
}
