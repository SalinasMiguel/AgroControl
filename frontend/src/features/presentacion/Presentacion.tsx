import { ClipboardCheck, Lightbulb, Sprout, Users, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Button from '../../components/ui/Button';
import PaisajeHero from '../../pages/inicio/PaisajeHero';
import { marcarVista, presentacionVista } from './presentacionVista';
import './presentacion.css';

const LAMINAS: { icono: LucideIcon; titulo: string; texto: string }[] = [
  { icono: Sprout, titulo: 'Bienvenido a AgroControl', texto: 'Su campo, en orden: parcelas, campañas, insumos y gente en un solo lugar.' },
  { icono: ClipboardCheck, titulo: 'Lo hecho, parcela por parcela', texto: 'Una lista por parcela le muestra qué labor está hecha y cuál falta.' },
  { icono: Users, titulo: 'Su equipo, claro', texto: 'Quién está activo, por qué falta alguien y a quién queda por pagar.' },
  { icono: Lightbulb, titulo: 'Ayuda cuando la pida', texto: 'Al fertilizar, toque el foco y verá qué abonos le sirven a ese cultivo. Los colores se cambian en su perfil, en Apariencia.' },
];

// Presentación al entrar: sale una vez por dispositivo y se puede repetir desde el menú del perfil.
export default function Presentacion() {
  const ref = useRef<HTMLDialogElement>(null);
  const [abierta, setAbierta] = useState(() => !presentacionVista());
  const [paso, setPaso] = useState(0);
  const lamina = LAMINAS[paso];
  const ultima = paso === LAMINAS.length - 1;

  useEffect(() => {
    const abrir = () => { setPaso(0); setAbierta(true); };
    window.addEventListener('agrocontrol:presentacion', abrir);
    return () => window.removeEventListener('agrocontrol:presentacion', abrir);
  }, []);
  useEffect(() => {
    const dialogo = ref.current;
    if (!abierta || !dialogo || dialogo.open) return;
    dialogo.showModal();
    // showModal enfoca el primer botón (Saltar): Enter debe avanzar, no cerrar
    dialogo.querySelector<HTMLButtonElement>('.btn-primary')?.focus();
  }, [abierta]);

  const cerrar = () => { marcarVista(); ref.current?.close(); setAbierta(false); };
  if (!abierta) return null;

  return (
    <dialog ref={ref} className="presentacion" aria-labelledby="presentacion-titulo" onCancel={(e) => { e.preventDefault(); cerrar(); }}>
      <div className="presentacion__dibujo"><PaisajeHero noche={false} /></div>
      <div className="presentacion__texto" key={paso} aria-live="polite">
        <span className="presentacion__icono"><lamina.icono size={30} aria-hidden /></span>
        <h2 id="presentacion-titulo">{lamina.titulo}</h2>
        <p>{lamina.texto}</p>
      </div>
      <div className="presentacion__puntos" role="img" aria-label={`Paso ${paso + 1} de ${LAMINAS.length}`}>
        {LAMINAS.map((l, i) => <span key={l.titulo} className={i === paso ? 'activo' : ''} />)}
      </div>
      <div className="presentacion__botones">
        {ultima ? <span /> : <Button variant="ghost" type="button" onClick={cerrar}>Saltar</Button>}
        <Button type="button" onClick={() => (ultima ? cerrar() : setPaso(paso + 1))}>{ultima ? 'Empezar' : 'Siguiente'}</Button>
      </div>
    </dialog>
  );
}
