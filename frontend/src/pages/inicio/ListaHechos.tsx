import { SquareCheck, SquareX } from 'lucide-react';
import { porcentaje, type GrupoHechos, type Hecho } from './hechos';

export function Hechos({ items }: { items: Hecho[] }) {
  return (
    <ul className="hechos">
      {items.map((i) => (
        <li key={i.clave} className={i.hecho ? 'hechos__si' : 'hechos__no'}>
          {i.hecho ? <SquareCheck size={18} aria-label="Hecho" /> : <SquareX size={18} aria-label="Falta" />}
          <span>{i.texto}</span>
        </li>
      ))}
    </ul>
  );
}

// Cada grupo con su porcentaje y, debajo, qué está hecho y qué falta. Los primeros vienen abiertos.
export default function ListaHechos({ grupos }: { grupos: GrupoHechos[] }) {
  return (
    <div className="hechos-grupos">
      {grupos.map((g, i) => (
        <details key={g.clave} open={i < 3}>
          <summary><span>{g.titulo}</span><strong>{porcentaje(g.items)} %</strong></summary>
          <Hechos items={g.items} />
        </details>
      ))}
    </div>
  );
}
