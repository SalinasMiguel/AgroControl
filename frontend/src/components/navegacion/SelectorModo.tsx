import { Navigation } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { elegirModo, MODOS, useModoNav, type ModoNav } from '../../shared/navegacion/modo';

// Mini dibujos de cada modo para elegir sin leer
function Vista({ modo }: { modo: ModoNav }) {
  if (modo === 'iconos') return <svg viewBox="0 0 60 40" aria-hidden><rect x="1" y="1" width="58" height="38" rx="5" className="v-fondo" /><rect x="1" y="1" width="8" height="38" rx="4" className="v-acento" />{[8, 16, 24].map((y) => <circle key={y} cx="5" cy={y} r="2" className="v-fondo" />)}<rect x="11" y="14" width="18" height="14" rx="2" className="v-linea" /><rect x="33" y="8" width="22" height="6" rx="2" className="v-linea" /></svg>;
  if (modo === 'lateral') return <svg viewBox="0 0 60 40" aria-hidden><rect x="1" y="1" width="58" height="38" rx="5" className="v-fondo" /><rect x="1" y="1" width="16" height="38" rx="5" className="v-acento" /><rect x="22" y="8" width="32" height="6" rx="2" className="v-linea" /><rect x="22" y="18" width="24" height="6" rx="2" className="v-linea" /></svg>;
  if (modo === 'rueda') return <svg viewBox="0 0 60 40" aria-hidden><rect x="1" y="1" width="58" height="38" rx="5" className="v-fondo" /><circle cx="30" cy="20" r="14" className="v-linea" /><circle cx="30" cy="20" r="6" className="v-acento" />{[0, 60, 120, 180, 240, 300].map((a) => <circle key={a} cx={30 + 14 * Math.cos((a * Math.PI) / 180)} cy={20 + 14 * Math.sin((a * Math.PI) / 180)} r="3" className="v-acento" />)}</svg>;
  return <svg viewBox="0 0 60 40" aria-hidden><rect x="1" y="1" width="58" height="38" rx="5" className="v-fondo" />{[4, 19, 34, 49].map((x) => <rect key={x} x={x} y="5" width="12" height="9" rx="2" className="v-acento" />)}<rect x="6" y="20" width="48" height="6" rx="2" className="v-linea" /></svg>;
}

export default function SelectorModo() {
  const modo = useModoNav();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, [abierto]);
  return (
    <div className="selector-modo" ref={caja}>
      <button type="button" className="btn-ghost selector-modo__boton" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} title="Cómo navegar">
        <Navigation size={17} aria-hidden /> Navegar
      </button>
      {abierto && (
        <div className="selector-modo__menu" role="menu">
          <p>¿Cómo prefiere moverse por la app?</p>
          {(Object.keys(MODOS) as ModoNav[]).map((m) => (
            <button key={m} type="button" role="menuitemradio" aria-checked={modo === m}
              className={`selector-modo__opcion${modo === m ? ' selector-modo__opcion--activa' : ''}`}
              onClick={() => { elegirModo(m); setAbierto(false); }}>
              <Vista modo={m} />
              <span><strong>{MODOS[m].nombre}</strong><small>{MODOS[m].descripcion}</small></span>
            </button>
          ))}
          <small className="muted">También: Ctrl+K para buscar cualquier sección.</small>
        </div>
      )}
    </div>
  );
}
