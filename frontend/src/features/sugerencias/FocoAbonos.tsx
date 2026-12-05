import { Lightbulb } from 'lucide-react';
import type { Insumo } from '../insumos/models/Insumo';
import { enAlmacen, sugerirAbonos } from './abonos';

// Cerrado hasta que lo tocan: ayuda sin estorbar. Solo aparece en labores donde se abona.
export default function FocoAbonos({ cultivo, tipoLabor, insumos }: { cultivo?: string; tipoLabor: string; insumos: Insumo[] }) {
  if (!cultivo || (tipoLabor !== 'FERTILIZACION' && tipoLabor !== 'SIEMBRA')) return null;
  const sugerencia = sugerirAbonos(cultivo);
  if (!sugerencia) return null;
  return (
    <details className="foco">
      <summary><Lightbulb size={18} aria-hidden /> Abonos que sirven para {cultivo.toLowerCase()}</summary>
      <ul>
        {sugerencia.abonos.map((abono) => {
          const propios = enAlmacen(abono, insumos);
          return (
            <li key={abono.nombre}>
              <strong>{abono.nombre}</strong>: {abono.cuando}.
              {propios.length > 0 && <small> En su almacén: {propios.map((i) => i.nombre).join(', ')}.</small>}
            </li>
          );
        })}
      </ul>
      {sugerencia.ojo && <p>{sugerencia.ojo}</p>}
      <p className="muted">Guía general. La dosis la define su análisis de suelo o su agrónomo.</p>
    </details>
  );
}
