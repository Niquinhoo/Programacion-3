// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Botón del encabezado que muestra u oculta el campo de notas opcionales.
import Icon from '../Icon.jsx';

export default function NotesToggle({ open, onToggle }) {
  return <button type="button" className="icon-button note-toggle" aria-label="Notas opcionales" aria-expanded={open} onClick={onToggle}><Icon name="create-outline" size={20} /></button>;
}
