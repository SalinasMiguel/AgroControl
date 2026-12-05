import StatusBadge from '../../../components/ui/StatusBadge';
import { laborPendiente } from '../../../shared/utils/estados';
import { formatFecha } from '../../../utils/formato';
import type { Campana } from '../../campanas/models/Campana';
import { etiquetaCampana, type Catalogos } from '../../campanas/utils/etiquetas';
import type { Labor } from '../models/Labor';
import Button from '../../../components/ui/Button';
import EmptyState from '../../../components/ui/EmptyState';
import MenuAcciones from '../../../components/ui/MenuAcciones';
import { nombreLabor } from '../models/Labor';

interface LaborTableProps {
  labores: Labor[];
  campanas: Campana[];
  catalogos: Catalogos;
  // Cada acción es opcional: la página solo pasa las que el rol puede usar
  onEditar?: (labor: Labor) => void;
  onIniciar?: (labor: Labor) => void;
  onEjecutar?: (labor: Labor) => void;
  onCancelar?: (labor: Labor) => void;
  onReabrir?: (labor: Labor) => void;
  onInsumos: (labor: Labor) => void;
  onBitacora: (labor: Labor) => void;
  onOrden?: (labor: Labor) => void;
  onAsignar?: (labor: Labor) => void;
  // Nombres de los operarios por labor; si no viene, no se muestra la columna
  asignados?: Map<number, string[]>;
}

export default function LaborTable({
  labores,
  campanas,
  catalogos,
  onEditar,
  onIniciar,
  onEjecutar,
  onCancelar,
  onReabrir,
  onInsumos,
  onOrden,
  onBitacora,
  onAsignar,
  asignados,
}: LaborTableProps) {
  const campana = (id: number) => campanas.find((item) => item.id === id);

  if (labores.length === 0) {
    return <EmptyState title="No hay labores para mostrar." />;
  }

  return (
    <div className="table-card">
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Labor</th>
              <th>Campaña</th>
              <th>Planificada</th>
              <th>Ejecutada</th>
              {asignados && <th>Operarios</th>}
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {labores.map((labor) => {
              const campanaLabor = campana(labor.campanaId);
              const operarios = asignados?.get(labor.id) ?? [];
              const abierta = labor.estado === 'PLANIFICADA' || labor.estado === 'ASIGNADA';
              const pendiente = laborPendiente(labor);
              const todas: { texto: string; hacer?: (l: Labor) => void; si: boolean }[] = [
                { texto: 'Iniciar', hacer: onIniciar, si: abierta },
                { texto: 'Ejecutar', hacer: onEjecutar, si: pendiente },
                { texto: 'Reabrir', hacer: onReabrir, si: labor.estado === 'EJECUTADA' },
                { texto: 'Editar', hacer: onEditar, si: abierta },
                { texto: 'Asignar', hacer: onAsignar, si: pendiente },
                { texto: 'Orden', hacer: onOrden, si: true },
                { texto: 'Insumos', hacer: onInsumos, si: true },
                { texto: 'Bitácora', hacer: onBitacora, si: true },
                { texto: 'Cancelar', hacer: onCancelar, si: pendiente },
              ];
              const visibles = todas.filter((a): a is { texto: string; hacer: (l: Labor) => void; si: boolean } => a.si && !!a.hacer);
              const [principal, ...secundarias] = visibles;
              return (
                <tr key={labor.id} title={labor.motivoCancelacion ?? undefined}>
                  <td className="code-cell code-cell--nombre">{nombreLabor(labor.tipo)}</td>
                  <td>{campanaLabor ? etiquetaCampana(campanaLabor, catalogos) : `Campaña ${labor.campanaId}`}</td>
                  <td>{formatFecha(labor.fechaPlan)}</td>
                  <td>{formatFecha(labor.fechaEjecucion)}</td>
                  {asignados && <td>{operarios.length > 0 ? operarios.join(', ') : <span className="muted">Sin asignar</span>}</td>}
                  <td><StatusBadge estado={labor.estado} /></td>
                  <td>
                    <div className="table-actions table-actions--fila">
                      {/* A la vista solo el siguiente paso; lo demás en "Más". */}
                      {principal && <Button variant="secondary" size="sm" type="button" onClick={() => principal.hacer(labor)}>{principal.texto}</Button>}
                      <MenuAcciones>
                        {secundarias.map((a) => (
                          <Button key={a.texto} variant="secondary" size="sm" type="button" className={a.texto === 'Cancelar' ? 'menu-acciones__peligro' : undefined} onClick={() => a.hacer(labor)}>{a.texto}</Button>
                        ))}
                      </MenuAcciones>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
