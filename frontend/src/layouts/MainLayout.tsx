import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import AvisoConexion from '../components/common/AvisoConexion';
import AvisoPrueba from '../features/empresa/AvisoPrueba';
import AvisoSinGuardar from '../components/common/AvisoSinGuardar';
import Header from '../components/common/Header';
import Sidebar from '../components/common/Sidebar';
import SidebarIconos from '../components/navegacion/SidebarIconos';
import BarraInferior from '../components/navegacion/BarraInferior';
import BarraTarjetas from '../components/navegacion/BarraTarjetas';
import BuscadorRapido from '../components/navegacion/BuscadorRapido';
import RuedaNavegacion, { BotonRueda } from '../components/navegacion/RuedaNavegacion';
import { etiquetarTablas } from '../shared/utils/etiquetarTablas';
import { useModoNav } from '../shared/navegacion/modo';
import { useAuth } from '../features/auth/context/useAuth';
import { precargarPaginas } from '../routes/paginas';
import Presentacion from '../features/presentacion/Presentacion';
import { registrarVisita } from '../features/opinion/registrarVisita';

export default function MainLayout() {
  const { sesion, puedeVer } = useAuth();
  const rol = sesion?.rol;
  const contenido = useRef<HTMLElement>(null);
  const modo = useModoNav();
  const [rueda, setRueda] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => (contenido.current ? etiquetarTablas(contenido.current) : undefined), []);
  useEffect(() => { if (rol) precargarPaginas(puedeVer); }, [rol, puedeVer]);
  useEffect(() => {
    const abrir = () => setRueda(true);
    window.addEventListener('agrocontrol:rueda', abrir);
    return () => window.removeEventListener('agrocontrol:rueda', abrir);
  }, []);
  useEffect(() => { if (rol) registrarVisita(pathname); }, [pathname, rol]);
  // Al cambiar de pantalla, arriba de todo (en celular se nota)
  useEffect(() => { contenido.current?.scrollTo?.({ top: 0 }); window.scrollTo?.({ top: 0 }); }, [pathname]);

  return (
    <div className={`app-shell app-shell--${modo}`}>
      {modo === 'lateral' && <Sidebar />}
      {modo === 'iconos' && <SidebarIconos />}
      <div className="app-shell__main">
        <Header />
        {modo === 'tarjetas' && <BarraTarjetas />}
        <AvisoConexion />
        <AvisoPrueba />
        <main className="app-content" ref={contenido}>
          <Suspense fallback={<div className="state-card">Cargando...</div>}>
            <div key={pathname} className="pantalla-entrada"><Outlet /></div>
          </Suspense>
        </main>
      </div>
      {modo === 'rueda' && <BotonRueda onAbrir={() => setRueda(true)} />}
      <BarraInferior onMas={() => setRueda(true)} />
      <RuedaNavegacion abierta={rueda} onCerrar={() => setRueda(false)} />
      <BuscadorRapido />
      <AvisoSinGuardar />
      <Presentacion />
    </div>
  );
}
