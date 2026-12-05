import { ChevronRight, Compass } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { useSecciones } from '../../components/navegacion/useSecciones';
import { useAuth } from '../../features/auth/context/useAuth';
import { GRUPOS, nombreDe, type Grupo } from '../../shared/navegacion/secciones';
import { ICONO_SECCION } from '../../shared/utils/iconos';
import { abrirRueda } from '../../shared/navegacion/eventos';

// "¿A dónde vamos?": un riel deslizable por grupo, con tarjetas grandes y fáciles de tocar.
export default function RielesSecciones() {
  const { sesion } = useAuth();
  const items = useSecciones().filter((i) => i.seccion !== 'inicio');
  const grupos = (['campo', 'almacen', 'plata', 'gestion'] as Grupo[]).map((g) => ({ g, items: items.filter((i) => i.grupo === g) }))
    .filter((x) => x.items.length > 0);
  return (
    <section className="carriles" aria-label="Secciones">
      <div className="barra-resultados">
        <h2 className="inicio-titulo">¿A dónde vamos?</h2>
        <button type="button" className="chip" onClick={abrirRueda}><Compass size={16} aria-hidden /> Ver todo en la rueda</button>
      </div>
      {grupos.map(({ g, items: delGrupo }) => (
        <div key={g} className="carril" style={{ '--color': GRUPOS[g].color, '--claro': GRUPOS[g].claro } as CSSProperties}>
          <p className="carril__titulo"><strong>{GRUPOS[g].nombre}</strong> <span>{GRUPOS[g].descripcion}</span></p>
          <div className="carril__pista">
            {delGrupo.map((it) => {
              const Icono = ICONO_SECCION[it.seccion];
              return (
                <Link key={it.seccion} to={it.ruta} className="carril__tarjeta">
                  <span className="carril__icono"><Icono size={24} aria-hidden /></span>
                  <strong>{nombreDe(it, sesion?.rol)}</strong>
                  <small>{it.descripcion}</small>
                  <ChevronRight className="carril__flecha" size={18} aria-hidden />
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
