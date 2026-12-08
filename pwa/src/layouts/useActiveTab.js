// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Qué pestaña está activa. Con el detalle abierto (/expenses/:id) sigue activa la pantalla de fondo.
import { useLocation, useMatch } from 'react-router-dom';

export default function useActiveTab() {
  const location = useLocation();
  const detail = Boolean(useMatch('/expenses/:id'));
  const path = detail ? location.state?.backgroundPath || '/expenses' : location.pathname;
  return { path, detail, home: path === '/', settings: path === '/settings', state: location.state };
}
