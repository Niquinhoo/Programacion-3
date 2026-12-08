// [CAPA VISTA (pantalla) — solo dibuja; la lógica está en hooks/servicios.]
// Pestaña Ajustes: interruptores guardados en el Context y laboratorio de vibraciones.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { categories } from '../data/categories.js';
import { useExpenses } from '../context/ExpensesContext.jsx';
import useVibration from '../hooks/useVibration.js';
import Icon from '../components/Icon.jsx';

const groups = [
  { title: 'CUENTA', rows: [
    { label: 'Editar perfil', icon: 'person-outline', message: 'El perfil es de ejemplo. La edición de cuentas no está habilitada en esta demostración.' },
    { label: 'Notificaciones', icon: 'notifications-outline', setting: 'notifications' },
  ] },
  { title: 'APP', rows: [
    { label: 'Modo oscuro', icon: 'color-palette-outline', setting: 'darkMode' },
    { label: 'Vibración', icon: 'phone-portrait-outline', setting: 'vibration' },
    { label: 'Probar vibraciones', icon: 'phone-portrait-outline', action: 'vibrationLab' },
    { label: 'Seguridad', icon: 'shield-checkmark-outline', message: 'La app no solicita credenciales. Los gastos y los ajustes se guardan en este navegador.' },
    { label: 'Categorías', icon: 'pie-chart-outline', message: `Categorías disponibles: ${categories.join(', ')}.` },
    { label: 'Moneda y formato', icon: 'wallet-outline', value: 'ARS', message: 'Los montos se muestran en pesos argentinos (ARS), con punto para miles y coma para decimales.' },
  ] },
  { title: 'SOPORTE', rows: [
    { label: 'Ayuda y soporte', icon: 'help-circle-outline', message: 'Registrá un gasto desde Inicio. Para eliminarlo, abrí su detalle y tocá Eliminar gasto.' },
    { label: 'Enviar sugerencia', icon: 'chatbox-ellipses-outline', message: 'El envío de sugerencias no está habilitado en esta demostración.' },
    { label: 'Sobre la app', icon: 'information-circle-outline', value: 'v3.0.0', message: 'ExpenseTracker · PWA del Sprint 3.' },
  ] },
];

export default function SettingsScreen({ active }) {
  const [message, setMessage] = useState('');
  const { settings, updateSetting } = useExpenses();
  const vibration = useVibration();
  const location = useLocation();
  const navigate = useNavigate();
  // El panel se abre con estado de historial, para que «atrás» lo cierre.
  const open = (panel) => navigate(location.pathname, { state: { ...location.state, [panel]: true } });

  function switchProps(setting) {
    if (setting !== 'vibration') return { checked: settings[setting], onChange: (event) => updateSetting(setting, event.target.checked) };
    return {
      checked: vibration.enabled,
      disabled: !vibration.supported,
      'aria-describedby': 'vibration-hint',
      'data-vibration': 'none',
      onChange: (event) => vibration.setEnabled(event.target.checked),
    };
  }

  return <div className="screen-scroll" hidden={!active}><div className="settings-page"><h1>Configuración</h1>
    {groups.map((group, groupIndex) => <section className="settings-section" key={group.title}><h2>{group.title}</h2><div className="settings-card">
      {groupIndex === 0 && <div className="profile-row"><span className="avatar">N</span><span><strong>Nicolás</strong><small>Modo demostración</small></span><span className="demo-label">DEMO</span></div>}
      {group.rows.map(({ label, icon, value, message: hint, setting, action }) => setting
        ? <label className="settings-row" key={label}><Icon name={icon} size={20} />
          <span className="setting-label">{label}{setting === 'vibration' && <small className="setting-hint" id="vibration-hint" aria-hidden="true">{vibration.supported ? 'En los botones y al guardar o eliminar.' : 'No disponible en este navegador.'}</small>}</span>
          <input type="checkbox" role="switch" className="setting-switch" aria-label={label} {...switchProps(setting)} />
        </label>
        : <button className="settings-row" key={label} data-vibration={action ? 'open' : undefined} onClick={() => (action ? open(action) : setMessage(hint))}><Icon name={icon} size={20} /><span className="setting-label">{label}</span>{value && <span className="setting-value">{value}</span>}<Icon name="chevron-forward" size={15} /></button>)}
    </div></section>)}
    <button className="logout-button" onClick={() => setMessage('Esta demostración no usa cuentas: no hay una sesión que cerrar.')}><Icon name="log-out-outline" size={21} /><span>Cerrar sesión</span><Icon name="chevron-forward" size={15} /></button>
    {message && <section className="notice" role="status"><p>{message}</p><button className="text-button" onClick={() => setMessage('')}>Entendido</button></section>}
  </div></div>;
}
