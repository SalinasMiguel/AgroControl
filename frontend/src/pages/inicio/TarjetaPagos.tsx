import { Wallet } from 'lucide-react';
import { Link } from 'react-router';
import EmptyState from '../../components/ui/EmptyState';
import { bs, operacionService, type Jornal, type Trabajador } from '../../features/operacion/operacionService';
import { useCarga } from '../../hooks/useCarga';
import ListaHechos from './ListaHechos';

const cargar = async (signal: AbortSignal) => {
  const [trabajadores, jornales] = await Promise.all([operacionService.trabajadores(signal), operacionService.jornales(signal)]);
  return { trabajadores, jornales };
};

// A quién ya se le pagó y a quién falta. Solo cuenta quien trabajó hace poco o tiene saldo pendiente.
export default function TarjetaPagos() {
  const { datos, loading, error } = useCarga(cargar, { trabajadores: [] as Trabajador[], jornales: [] as Jornal[] }, undefined, 'inicio-pagos');
  const items = datos.trabajadores
    .filter((t) => t.porPagarBs > 0 || datos.jornales.some((j) => j.trabajadorId === t.id))
    .map((t) => ({ clave: t.id, texto: t.porPagarBs > 0 ? `${t.nombre}: faltan ${bs(t.porPagarBs)}` : t.nombre, hecho: t.porPagarBs <= 0 }));
  return (
    <article className="list-card">
      <h3><Wallet size={18} aria-hidden />Miembros</h3>
      {loading && <p className="muted">Cargando...</p>}
      {!loading && error && <div className="form-error">{error}</div>}
      {!loading && !error && (items.length === 0
        ? <EmptyState title="Sin jornales por ahora." description="Aquí verá a quién ya pagó y a quién falta." />
        : <ListaHechos grupos={[{ clave: 'pagos', titulo: 'Pagos', items }]} />)}
      <Link className="button-link" to="/personal">Ver personal</Link>
    </article>
  );
}
