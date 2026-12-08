// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Abre un panel (alta, laboratorio…) agregando una marca al estado del historial: así «atrás» lo cierra.
import { useLocation, useNavigate } from 'react-router-dom';

export default function useHistoryPanel() {
  const location = useLocation();
  const navigate = useNavigate();
  return (panel) => navigate(location.pathname + location.search, { state: { ...location.state, [panel]: true } });
}
