import { MoreHorizontal } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

// Menú "Más" para las acciones secundarias de una fila: deja a la vista solo la principal.
// Se cierra al elegir una opción, al hacer clic fuera o con Escape.
export default function MenuAcciones({ children, etiqueta = 'Más' }: { children: ReactNode; etiqueta?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  // Posición fija junto al botón: así la tabla con scroll horizontal no recorta el menú.
  const [pos, setPos] = useState<CSSProperties>({});
  const alAbrir = () => {
    const el = ref.current;
    if (!el?.open) return;
    const r = el.getBoundingClientRect();
    const abajo = window.innerHeight - r.bottom > 260;
    setPos({ position: 'fixed', right: Math.max(8, window.innerWidth - r.right), ...(abajo ? { top: r.bottom + 6 } : { bottom: window.innerHeight - r.top + 6 }) });
  };

  useEffect(() => {
    const cerrar = (e: Event) => {
      const el = ref.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !el.contains(e.target as Node)) el.open = false;
    };
    const alMover = () => { if (ref.current?.open) ref.current.open = false; };
    document.addEventListener('pointerdown', cerrar);
    document.addEventListener('keydown', cerrar);
    window.addEventListener('scroll', alMover, true);
    window.addEventListener('resize', alMover);
    return () => {
      window.removeEventListener('scroll', alMover, true);
      window.removeEventListener('resize', alMover);
      document.removeEventListener('pointerdown', cerrar);
      document.removeEventListener('keydown', cerrar);
    };
  }, []);

  return (
    <details className="menu-acciones" ref={ref} onToggle={alAbrir}>
      <summary className="btn-link btn-con-icono" aria-label={`${etiqueta} acciones`}>
        <MoreHorizontal size={14} aria-hidden /> {etiqueta}
      </summary>
      <div className="menu-acciones__lista" style={pos} onClick={() => { if (ref.current) ref.current.open = false; }}>
        {children}
      </div>
    </details>
  );
}
