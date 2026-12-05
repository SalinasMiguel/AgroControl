import { Box, House, Settings2, NotebookPen, Search, Sprout, Wheat, type LucideIcon } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useAuth } from '../../features/auth/context/useAuth';
import { abrirBuscador } from '../../shared/navegacion/eventos';
import { GRUPOS, nombreDe, type Grupo } from '../../shared/navegacion/secciones';
import { ICONO_SECCION } from '../../shared/utils/iconos';
import { useSecciones } from './useSecciones';

const ICONO_GRUPO: Record<Grupo, LucideIcon> = { inicio: House, campo: Wheat, almacen: Box, plata: NotebookPen, gestion: Settings2 };
const CORTO: Record<Grupo, string> = { inicio: 'Inicio', campo: 'Campo', almacen: 'Almacén', plata: 'Costos', gestion: 'Gestión' };

// Barra angosta: un botón por grupo; al pasar el mouse (o al tocarlo) se abre la lista de ese grupo.
export default function SidebarIconos() {
  const { sesion } = useAuth();
  const items = useSecciones();
  const { pathname } = useLocation();
  // El panel se cierra solo al cambiar de pantalla: recuerda en qué ruta se abrió.
  const [panel, setPanel] = useState<{ g: Grupo; ruta: string } | null>(null);
  const abierto = panel?.ruta === pathname ? panel.g : null;
  const setAbierto = (g: Grupo | null) => setPanel(g ? { g, ruta: pathname } : null);
  const grupos = (Object.keys(GRUPOS) as Grupo[]).map((g) => ({ g, items: items.filter((i) => i.grupo === g) })).filter((x) => x.items.length > 0);
  const activo = (ruta: string) => (ruta === '/' ? pathname === '/' : pathname.startsWith(ruta));

  return (
    <aside className="riel" onMouseLeave={() => setAbierto(null)}>
      <NavLink to="/" className="riel__marca" title="AgroControl"><Sprout size={22} aria-hidden /></NavLink>
      <button type="button" className="riel__boton" onClick={abrirBuscador} title="Buscar (Ctrl K)">
        <Search size={20} aria-hidden /><span>Buscar</span>
      </button>
      <nav className="riel__nav" aria-label="Navegación principal">
        {grupos.map(({ g, items: delGrupo }) => {
          const Icono = ICONO_GRUPO[g];
          const enEste = delGrupo.some((i) => activo(i.ruta));
          if (g === 'inicio') {
            return (
              <NavLink key={g} to="/" end className={({ isActive }) => `riel__boton${isActive ? ' riel__boton--activo' : ''}`}>
                <Icono size={21} aria-hidden /><span>{CORTO[g]}</span>
              </NavLink>
            );
          }
          return (
            <div key={g} className="riel__grupo" onMouseEnter={() => setAbierto(g)} style={{ '--color': GRUPOS[g].color } as CSSProperties}>
              <button type="button" className={`riel__boton${enEste ? ' riel__boton--activo' : ''}`} aria-expanded={abierto === g}
                onClick={() => setAbierto(abierto === g ? null : g)}>
                <Icono size={21} aria-hidden /><span>{CORTO[g]}</span>
              </button>
              {abierto === g && (
                <div className="riel__panel" role="menu">
                  <p>{GRUPOS[g].nombre}</p>
                  {delGrupo.map((item) => {
                    const I = ICONO_SECCION[item.seccion];
                    return (
                      <NavLink key={item.ruta} to={item.ruta} role="menuitem"
                        className={({ isActive }) => `riel__item${isActive ? ' riel__item--activo' : ''}`}>
                        <I size={17} aria-hidden />
                        <span><strong>{nombreDe(item, sesion?.rol)}</strong><small>{item.descripcion}</small></span>
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
