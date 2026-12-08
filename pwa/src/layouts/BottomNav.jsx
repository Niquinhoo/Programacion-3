// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Barra inferior con las 3 pestañas. La activa la decide el layout (path), no la URL: con el detalle abierto
// sigue resaltada la pantalla de fondo.
import { NavLink } from 'react-router-dom';
import Icon from '../components/Icon.jsx';

const links = [['/', 'Inicio', 'home'], ['/expenses', 'Gastos', 'bar-chart'], ['/settings', 'Ajustes', 'settings']];

export default function BottomNav({ path }) {
  return <nav className="bottom-nav" aria-label="Navegación principal" data-vibration="navigate">{links.map(([to, label, icon]) => <NavLink key={to} to={to} end={to === '/'} className={() => `nav-link${path === to ? ' active' : ''}`}><span className="nav-icon"><Icon name={icon} size={25} /></span><span>{label}</span></NavLink>)}</nav>;
}
