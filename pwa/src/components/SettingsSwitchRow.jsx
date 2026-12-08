// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Fila de Ajustes con interruptor (role="switch"). La vibración muestra además si está disponible.
import Icon from './Icon.jsx';

export default function SettingsSwitchRow({ label, icon, setting, switchProps, vibrationSupported }) {
  return <label className="settings-row"><Icon name={icon} size={20} />
    <span className="setting-label">{label}{setting === 'vibration' && <small className="setting-hint" id="vibration-hint" aria-hidden="true">{vibrationSupported ? 'En los botones y al guardar o eliminar.' : 'No disponible en este navegador.'}</small>}</span>
    <input type="checkbox" role="switch" className="setting-switch" aria-label={label} {...switchProps(setting)} />
  </label>;
}
