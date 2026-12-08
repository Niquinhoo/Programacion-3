// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Fila de Ajustes que se toca: abre un panel o muestra un aviso. value es el texto gris de la derecha.
import Icon from './Icon.jsx';

export default function SettingsLinkRow({ label, icon, value, opensPanel, onClick }) {
  return <button className="settings-row" data-vibration={opensPanel ? 'open' : undefined} onClick={onClick}><Icon name={icon} size={20} /><span className="setting-label">{label}</span>{value && <span className="setting-value">{value}</span>}<Icon name="chevron-forward" size={15} /></button>;
}
