import { useState, type FormEvent } from 'react';
import { ApiError } from '../../../api/apiClient';
import PageHeading from '../../../components/common/PageHeading';
import StatsGrid from '../../../components/common/StatsGrid';
import Button from '../../../components/ui/Button';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import EmptyState from '../../../components/ui/EmptyState';
import MotivoDialog from '../../../components/ui/MotivoDialog';
import StatusBadge from '../../../components/ui/StatusBadge';
import { useCarga } from '../../../hooks/useCarga';
import { MAX_MOTIVO_INACTIVIDAD, MOTIVOS_INACTIVIDAD } from '../../../shared/utils/motivosInactividad';
import { formatFecha, hoyISO } from '../../../utils/formato';
import { bs, operacionService, type Servicio, type Trabajador } from '../operacionService';

const cargar = async (signal: AbortSignal) => {
  const [trabajadores, jornales, contratistas, servicios, campanas] = await Promise.all([
    operacionService.trabajadores(signal), operacionService.jornales(signal), operacionService.contratistas(signal),
    operacionService.servicios(signal), operacionService.campanas(signal),
  ]);
  return { trabajadores, jornales, contratistas, servicios, campanas };
};
type Datos = Awaited<ReturnType<typeof cargar>>;
type Panel = 'trabajador' | 'jornal' | 'contratista' | 'servicio' | null;
const num = (v: string) => (v.trim() === '' ? null : Number(v));

// Jornaleros y contratistas: qué se les debe y a qué campaña se carga.
export default function PersonalPage() {
  const { datos, loading, error, recargar } = useCarga(cargar, { trabajadores: [], jornales: [], contratistas: [], servicios: [], campanas: [] } as Datos);
  const [panel, setPanel] = useState<Panel>(null);
  const [inactivando, setInactivando] = useState<Trabajador | null>(null);
  const [pagar, setPagar] = useState<Trabajador | null>(null);
  const [pagarServicio, setPagarServicio] = useState<Servicio | null>(null);
  const [montoPago, setMontoPago] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const deudaJornales = datos.trabajadores.reduce((s, t) => s + t.porPagarBs, 0);
  const deudaContratistas = datos.contratistas.reduce((s, c) => s + c.saldoBs, 0);
  const listo = () => { setPanel(null); recargar(); };

  const cambiarEstado = async (t: Trabajador, activo: boolean, motivo: string | null) => {
    await operacionService.editarTrabajador(t.id, {
      nombre: t.nombre, ci: t.ci, telefono: t.telefono, tarifaDiaBs: t.tarifaDiaBs, activo, motivoInactividad: motivo,
    });
    setInactivando(null);
    setAviso(activo ? `${t.nombre} vuelve a estar activo.` : `${t.nombre} queda inactivo: ${motivo}.`);
    recargar();
  };
  const reactivar = (t: Trabajador) =>
    cambiarEstado(t, true, null).catch((err: unknown) => setAviso(err instanceof Error ? err.message : 'No se pudo reactivar'));

  const confirmarPago = async () => {
    if (!pagar) return;
    setOcupado(true);
    try {
      const r = await operacionService.pagarJornales(pagar.id);
      setAviso(`Pagado a ${pagar.nombre}: ${bs(r.pagadoBs)}.`);
      recargar();
    } finally {
      setOcupado(false);
      setPagar(null);
    }
  };

  const registrarPagoServicio = async (e: FormEvent) => {
    e.preventDefault();
    if (!pagarServicio || !(Number(montoPago) > 0)) return;
    setOcupado(true);
    try {
      await operacionService.pagarServicio(pagarServicio.id, Number(montoPago));
      setAviso(`Pago de ${bs(Number(montoPago))} a ${pagarServicio.contratista} registrado.`);
      setPagarServicio(null);
      setMontoPago('');
      recargar();
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'No se pudo registrar el pago');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className="feature-page">
      <PageHeading
        eyebrow="CAMPO"
        titulo="Personal y contratistas"
        descripcion="Jornales y servicios de terceros. Lo que se carga a una campaña suma a su costo por hectárea."
        accion={<div className="acciones">
          <Button variant="secondary" onClick={() => setPanel('jornal')}>Cargar jornal</Button>
          <Button onClick={() => setPanel('servicio')}>Cargar servicio</Button>
        </div>}
      />
      <StatsGrid stats={[
        { etiqueta: 'Por pagar en jornales', valor: bs(deudaJornales) },
        { etiqueta: 'Saldo con contratistas', valor: bs(deudaContratistas) },
        { etiqueta: 'Trabajadores activos', valor: datos.trabajadores.filter((t) => t.activo).length },
      ]} />
      {aviso && <div className="form-success">{aviso}</div>}
      {error && <div className="state-card error">{error}</div>}
      {loading && datos.trabajadores.length === 0 && <div className="state-card">Cargando...</div>}

      {panel === 'trabajador' && <TrabajadorForm onListo={listo} onCerrar={() => setPanel(null)} />}
      {panel === 'jornal' && <JornalForm datos={datos} onListo={listo} onCerrar={() => setPanel(null)} onNuevoTrabajador={() => setPanel('trabajador')} />}
      {panel === 'contratista' && <ContratistaForm onListo={listo} onCerrar={() => setPanel(null)} />}
      {panel === 'servicio' && <ServicioForm datos={datos} onListo={listo} onCerrar={() => setPanel(null)} onNuevoContratista={() => setPanel('contratista')} />}

      <div className="barra-resultados">
        <h2 className="ficha-seccion">Trabajadores</h2>
        <Button size="sm" variant="secondary" onClick={() => setPanel('trabajador')}>Nuevo trabajador</Button>
      </div>
      {datos.trabajadores.length === 0 ? <EmptyState title="Sin trabajadores cargados." /> : (
        <div className="table-card"><div className="table-responsive">
          <table className="data-table tabla-compacta">
            <thead><tr><th>Nombre</th><th>Estado</th><th className="num">Por día</th><th className="num">Por pagar</th><th /></tr></thead>
            <tbody>{datos.trabajadores.map((t) => (
              <tr key={t.id} className={t.activo ? '' : 'fila-inactiva'}>
                <td><strong>{t.nombre}</strong>{t.telefono && <><br /><small className="muted">{t.telefono}</small></>}</td>
                <td><StatusBadge estado={t.activo ? 'ACTIVO' : 'INACTIVO'} />{!t.activo && <small className="celda-nota">{t.motivoInactividad ?? 'Sin motivo anotado'}</small>}</td>
                <td className="num">{bs(t.tarifaDiaBs)}</td>
                <td className="num">{bs(t.porPagarBs)}</td>
                <td><div className="table-actions">
                  {t.porPagarBs > 0 && <Button size="sm" variant="secondary" onClick={() => setPagar(t)}>Pagar</Button>}
                  {t.activo
                    ? <Button size="sm" variant="secondary" onClick={() => setInactivando(t)}>Marcar inactivo</Button>
                    : <Button size="sm" variant="secondary" onClick={() => void reactivar(t)}>Reactivar</Button>}
                </div></td>
              </tr>))}</tbody>
          </table>
        </div></div>
      )}

      {datos.jornales.length > 0 && (
        <>
          <h2 className="ficha-seccion">Jornales de los últimos 60 días</h2>
          <div className="table-card"><div className="table-responsive">
            <table className="data-table tabla-compacta">
              <thead><tr><th>Fecha</th><th>Trabajador</th><th>Tarea</th><th className="num">Días</th><th className="num">Monto</th><th>Estado</th></tr></thead>
              <tbody>{datos.jornales.map((j) => (
                <tr key={j.id}>
                  <td>{formatFecha(j.fecha)}</td><td>{j.trabajador}</td>
                  <td>{j.tarea ?? '—'}{j.campanaId && <><br /><small className="muted">{datos.campanas.find((c) => c.id === j.campanaId)?.etiqueta}</small></>}</td>
                  <td className="num">{j.dias}</td><td className="num">{bs(j.montoBs)}</td>
                  <td><span className={`status-badge ${j.pagado ? 'status-active' : 'status-neutral'}`}>{j.pagado ? 'Pagado' : 'Pendiente'}</span></td>
                </tr>))}</tbody>
            </table>
          </div></div>
        </>
      )}

      <div className="barra-resultados">
        <h2 className="ficha-seccion">Contratistas</h2>
        <Button size="sm" variant="secondary" onClick={() => setPanel('contratista')}>Nuevo contratista</Button>
      </div>
      {datos.contratistas.length === 0 ? <EmptyState title="Sin contratistas cargados." /> : (
        <div className="table-card"><div className="table-responsive">
          <table className="data-table tabla-compacta">
            <thead><tr><th>Contratista</th><th className="num">Total</th><th className="num">Pagado</th><th className="num">Saldo</th></tr></thead>
            <tbody>{datos.contratistas.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.nombre}</strong>{(c.servicio || c.telefono) && <><br /><small className="muted">{[c.servicio, c.telefono].filter(Boolean).join(' · ')}</small></>}</td>
                <td className="num">{bs(c.totalBs)}</td><td className="num">{bs(c.pagadoBs)}</td>
                <td className="num"><strong>{bs(c.saldoBs)}</strong></td>
              </tr>))}</tbody>
          </table>
        </div></div>
      )}

      {datos.servicios.length > 0 && (
        <>
          <h2 className="ficha-seccion">Servicios</h2>
          <div className="table-card"><div className="table-responsive">
            <table className="data-table tabla-compacta">
              <thead><tr><th>Fecha</th><th>Servicio</th><th className="num">Monto</th><th className="num">Saldo</th><th /></tr></thead>
              <tbody>{datos.servicios.map((s) => (
                <tr key={s.id}>
                  <td>{formatFecha(s.fecha)}</td>
                  <td>{s.descripcion}<br /><small className="muted">{s.contratista}{s.hectareas ? ` · ${s.hectareas} ha` : ''}</small></td>
                  <td className="num">{bs(s.montoBs)}</td><td className="num">{bs(s.saldoBs)}</td>
                  <td>{s.saldoBs > 0 && <Button size="sm" variant="secondary" onClick={() => { setPagarServicio(s); setMontoPago(String(s.saldoBs)); }}>Pagar</Button>}</td>
                </tr>))}</tbody>
            </table>
          </div></div>
        </>
      )}

      {pagarServicio && (
        <form className="entity-form" onSubmit={registrarPagoServicio}>
          <h3 className="panel-title">Pago a {pagarServicio.contratista}</h3>
          <label>Monto (Bs) · saldo {bs(pagarServicio.saldoBs)}
            <input type="number" step="0.01" min="0" max={pagarServicio.saldoBs} value={montoPago} onChange={(e) => setMontoPago(e.target.value)} autoFocus />
          </label>
          <div className="form-actions">
            <Button variant="secondary" type="button" onClick={() => setPagarServicio(null)}>Cancelar</Button>
            <Button type="submit" disabled={ocupado}>Registrar pago</Button>
          </div>
        </form>
      )}

      <MotivoDialog
        open={inactivando !== null}
        title={`Marcar inactivo a ${inactivando?.nombre ?? ''}`}
        confirmLabel="Marcar inactivo"
        aviso="No aparecerá al cargar jornales. Lo que se le debe se conserva."
        sugeridos={MOTIVOS_INACTIVIDAD}
        maxLength={MAX_MOTIVO_INACTIVIDAD}
        onConfirm={async (motivo) => { if (inactivando) await cambiarEstado(inactivando, false, motivo); }}
        onCancel={() => setInactivando(null)}
      />

      <ConfirmDialog
        open={pagar !== null}
        title="Pagar jornales"
        message={pagar ? `¿Marcar como pagados los jornales pendientes de ${pagar.nombre} (${bs(pagar.porPagarBs)})?` : ''}
        confirmLabel="Pagar"
        loadingLabel="Guardando..."
        loading={ocupado}
        onConfirm={confirmarPago}
        onCancel={() => setPagar(null)}
      />
    </section>
  );
}

function useEnvio(onListo: () => void) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enviar = async (e: FormEvent, accion: () => Promise<unknown>) => {
    e.preventDefault();
    try {
      setEnviando(true); setError(''); setErrors({});
      await accion();
      onListo();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.campos);
      setError(err instanceof Error ? err.message : 'No se pudo guardar');
    } finally {
      setEnviando(false);
    }
  };
  return { errors, error, enviando, enviar };
}

function Acciones({ onCerrar, enviando, texto }: { onCerrar: () => void; enviando: boolean; texto: string }) {
  return (
    <div className="form-actions">
      <Button variant="secondary" type="button" onClick={onCerrar}>Cerrar</Button>
      <Button type="submit" disabled={enviando}>{enviando ? 'Guardando...' : texto}</Button>
    </div>
  );
}

function TrabajadorForm({ onListo, onCerrar }: { onListo: () => void; onCerrar: () => void }) {
  const [f, setF] = useState({ nombre: '', ci: '', telefono: '', tarifaDiaBs: '' });
  const { errors, error, enviando, enviar } = useEnvio(onListo);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="entity-form" noValidate onSubmit={(e) => enviar(e, () => operacionService.crearTrabajador({ ...f, tarifaDiaBs: num(f.tarifaDiaBs) }))}>
      <h3 className="panel-title">Nuevo trabajador</h3>
      <div className="form-grid">
        <label>Nombre<input value={f.nombre} onChange={set('nombre')} maxLength={100} autoFocus />{errors.nombre && <small className="field-error">{errors.nombre}</small>}</label>
        <label>Pago por día (Bs)<input type="number" step="0.01" min="0" value={f.tarifaDiaBs} onChange={set('tarifaDiaBs')} />{errors.tarifaDiaBs && <small className="field-error">{errors.tarifaDiaBs}</small>}</label>
        <label>CI (opcional)<input value={f.ci} onChange={set('ci')} maxLength={20} /></label>
        <label>Teléfono (opcional)<input value={f.telefono} onChange={set('telefono')} maxLength={30} /></label>
      </div>
      {error && <div className="form-error">{error}</div>}
      <Acciones onCerrar={onCerrar} enviando={enviando} texto="Guardar trabajador" />
    </form>
  );
}

function JornalForm({ datos, onListo, onCerrar, onNuevoTrabajador }: { datos: Datos; onListo: () => void; onCerrar: () => void; onNuevoTrabajador: () => void }) {
  const activos = datos.trabajadores.filter((t) => t.activo);
  const [f, setF] = useState({ trabajadorId: activos[0]?.id.toString() ?? '', campanaId: '', fecha: hoyISO(), dias: '1', tarea: '' });
  const { errors, error, enviando, enviar } = useEnvio(onListo);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const tarifa = activos.find((t) => t.id === Number(f.trabajadorId))?.tarifaDiaBs;
  if (activos.length === 0) {
    return <div className="entity-form"><p>Primero cargue un trabajador.</p><div className="form-actions"><Button variant="secondary" onClick={onCerrar}>Cerrar</Button><Button onClick={onNuevoTrabajador}>Nuevo trabajador</Button></div></div>;
  }
  return (
    <form className="entity-form" noValidate onSubmit={(e) => enviar(e, () => operacionService.registrarJornal({
      trabajadorId: num(f.trabajadorId), campanaId: num(f.campanaId), fecha: f.fecha, dias: num(f.dias), tarea: f.tarea || null }))}>
      <h3 className="panel-title">Cargar jornal</h3>
      <div className="form-grid">
        <label>Trabajador<select value={f.trabajadorId} onChange={set('trabajadorId')}>{activos.map((t) => <option key={t.id} value={t.id}>{t.nombre} ({bs(t.tarifaDiaBs)}/día)</option>)}</select></label>
        <label>Días<input type="number" step="0.25" min="0.25" value={f.dias} onChange={set('dias')} />{errors.dias && <small className="field-error">{errors.dias}</small>}
          {tarifa !== undefined && num(f.dias) && <small className="muted">Monto: {bs(tarifa * Number(f.dias))}</small>}</label>
        <label>Fecha<input type="date" max={hoyISO()} value={f.fecha} onChange={set('fecha')} /></label>
        <label>Campaña (opcional)<select value={f.campanaId} onChange={set('campanaId')}><option value="">Sin campaña</option>{datos.campanas.map((c) => <option key={c.id} value={c.id}>{c.etiqueta}</option>)}</select></label>
        <label>Tarea<input value={f.tarea} onChange={set('tarea')} maxLength={120} placeholder="Carpida, banderillero, siembra..." /></label>
      </div>
      {error && <div className="form-error">{error}</div>}
      <Acciones onCerrar={onCerrar} enviando={enviando} texto="Guardar jornal" />
    </form>
  );
}

function ContratistaForm({ onListo, onCerrar }: { onListo: () => void; onCerrar: () => void }) {
  const [f, setF] = useState({ nombre: '', telefono: '', servicio: '' });
  const { errors, error, enviando, enviar } = useEnvio(onListo);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="entity-form" noValidate onSubmit={(e) => enviar(e, () => operacionService.crearContratista(f))}>
      <h3 className="panel-title">Nuevo contratista</h3>
      <div className="form-grid">
        <label>Nombre o empresa<input value={f.nombre} onChange={set('nombre')} maxLength={120} autoFocus />{errors.nombre && <small className="field-error">{errors.nombre}</small>}</label>
        <label>Qué hace<input value={f.servicio} onChange={set('servicio')} maxLength={120} placeholder="Cosecha, fumigación aérea, flete..." /></label>
        <label>Teléfono<input value={f.telefono} onChange={set('telefono')} maxLength={30} /></label>
      </div>
      {error && <div className="form-error">{error}</div>}
      <Acciones onCerrar={onCerrar} enviando={enviando} texto="Guardar contratista" />
    </form>
  );
}

function ServicioForm({ datos, onListo, onCerrar, onNuevoContratista }: { datos: Datos; onListo: () => void; onCerrar: () => void; onNuevoContratista: () => void }) {
  const [f, setF] = useState({ contratistaId: datos.contratistas[0]?.id.toString() ?? '', campanaId: '', fecha: hoyISO(), descripcion: '', hectareas: '', precioHa: '', montoBs: '' });
  const { errors, error, enviando, enviar } = useEnvio(onListo);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    const nuevo = { ...f, [k]: e.target.value };
    // Por hectárea: el monto se arma solo
    if ((k === 'hectareas' || k === 'precioHa') && num(nuevo.hectareas) && num(nuevo.precioHa)) {
      nuevo.montoBs = (Number(nuevo.hectareas) * Number(nuevo.precioHa)).toFixed(2);
    }
    setF(nuevo);
  };
  if (datos.contratistas.length === 0) {
    return <div className="entity-form"><p>Primero cargue un contratista.</p><div className="form-actions"><Button variant="secondary" onClick={onCerrar}>Cerrar</Button><Button onClick={onNuevoContratista}>Nuevo contratista</Button></div></div>;
  }
  return (
    <form className="entity-form" noValidate onSubmit={(e) => enviar(e, () => operacionService.registrarServicio({
      contratistaId: num(f.contratistaId), campanaId: num(f.campanaId), fecha: f.fecha, descripcion: f.descripcion,
      hectareas: num(f.hectareas), montoBs: num(f.montoBs) }))}>
      <h3 className="panel-title">Cargar servicio de contratista</h3>
      <div className="form-grid">
        <label>Contratista<select value={f.contratistaId} onChange={set('contratistaId')}>{datos.contratistas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
        <label>Servicio<input value={f.descripcion} onChange={set('descripcion')} maxLength={150} placeholder="Cosecha de soya" />{errors.descripcion && <small className="field-error">{errors.descripcion}</small>}</label>
        <label>Campaña (opcional)<select value={f.campanaId} onChange={set('campanaId')}><option value="">Sin campaña</option>{datos.campanas.map((c) => <option key={c.id} value={c.id}>{c.etiqueta}</option>)}</select></label>
        <label>Fecha<input type="date" max={hoyISO()} value={f.fecha} onChange={set('fecha')} /></label>
        <label>Hectáreas<input type="number" step="0.01" min="0" value={f.hectareas} onChange={set('hectareas')} /></label>
        <label>Precio por ha (Bs)<input type="number" step="0.01" min="0" value={f.precioHa} onChange={set('precioHa')} /></label>
        <label>Monto total (Bs)<input type="number" step="0.01" min="0" value={f.montoBs} onChange={set('montoBs')} />{errors.montoBs && <small className="field-error">{errors.montoBs}</small>}</label>
      </div>
      {error && <div className="form-error">{error}</div>}
      <Acciones onCerrar={onCerrar} enviando={enviando} texto="Guardar servicio" />
    </form>
  );
}
