import { Link } from 'react-router';
import type { Campana } from '../../features/campanas/models/Campana';
import { estadoDe, NOMBRE, type Estado } from './estadoParcela';
import type { Cultivo } from '../../features/cultivos/models/Cultivo';
import type { Parcela } from '../../features/parcelas/models/Parcela';
import type { Predio } from '../../features/predios/models/Predio';

interface Props { parcelas: Parcela[]; campanas: Campana[]; cultivos: Cultivo[]; predios: Predio[]; hoy: string }

// Las parcelas como franjas de tierra: el ancho sigue a las hectáreas y el color a lo que pasa en cada una.
export default function FranjaParcelas({ parcelas, campanas, cultivos, predios, hoy }: Props) {
  if (parcelas.length === 0) return null;
  const filas = parcelas.map((p) => {
    const { estado, campana } = estadoDe(campanas.filter((c) => c.parcelaId === p.id), hoy);
    const cultivo = cultivos.find((c) => c.id === campana?.cultivoId)?.nombre;
    const predio = predios.find((x) => x.id === p.predioId)?.nombre ?? '';
    return { p, estado, cultivo, predio };
  });
  const presentes = (Object.keys(NOMBRE) as Estado[]).filter((e) => filas.some((f) => f.estado === e));
  return (
    <section className="franja-parcelas" aria-label="Estado de las parcelas">
      <h2>Sus parcelas hoy</h2>
      <div className="franja-parcelas__tierra">
        {filas.map(({ p, estado, cultivo, predio }) => (
          <Link key={p.id} to={`/parcelas/${p.id}`} className={`franja-parcelas__lote franja-parcelas__lote--${estado}`}
            style={{ flexGrow: Math.max(p.areaHa ?? 1, 1) }}
            title={`${predio} · ${p.codigo}: ${NOMBRE[estado]}${cultivo ? ` (${cultivo})` : ''}${p.areaHa ? ` · ${p.areaHa} ha` : ''}`}>
            <strong>{p.codigo}</strong>
            <span>{cultivo ?? NOMBRE[estado]}</span>
          </Link>
        ))}
      </div>
      <ul className="franja-parcelas__leyenda">
        {presentes.map((e) => <li key={e}><i className={`franja-parcelas__punto franja-parcelas__lote--${e}`} />{NOMBRE[e]}</li>)}
      </ul>
    </section>
  );
}
