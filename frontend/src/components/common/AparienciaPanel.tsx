import { useState } from 'react';
import { aplicarTema, aplicarTono, temaGuardado, tonoGuardado, type Tema } from '../../shared/tema/tema';
import Button from '../ui/Button';

const TEMAS: { valor: Tema; nombre: string }[] = [
  { valor: 'claro', nombre: 'Claro' },
  { valor: 'auto', nombre: 'Automático' },
  { valor: 'oscuro', nombre: 'Oscuro suave' },
];
const TONO_AGROCONTROL = 150;

// Configuración de colores: se ve al instante mientras se mueve la barra.
export default function AparienciaPanel() {
  const [tema, setTema] = useState(temaGuardado);
  const [tono, setTono] = useState(tonoGuardado);
  const cambiarTono = (valor: number | null) => { aplicarTono(valor); setTono(valor); };

  return (
    <div className="apariencia">
      <fieldset className="apariencia__temas">
        <legend>Fondo</legend>
        {TEMAS.map((t) => (
          <label key={t.valor}>
            <input type="radio" name="tema" checked={tema === t.valor} onChange={() => { aplicarTema(t.valor); setTema(t.valor); }} />
            {t.nombre}
          </label>
        ))}
      </fieldset>
      <label className="apariencia__tono">
        Color que más le guste a la vista
        <input type="range" min={0} max={360} step={5} value={tono ?? TONO_AGROCONTROL} onChange={(e) => cambiarTono(Number(e.target.value))} />
      </label>
      <div className="apariencia__muestra" aria-hidden>
        <span className="btn-primary">Botón</span><span className="status-badge">Etiqueta</span><span>Así se lee el texto.</span>
      </div>
      <Button variant="secondary" size="sm" type="button" disabled={tono === null} onClick={() => cambiarTono(null)}>Volver al color de AgroControl</Button>
    </div>
  );
}
