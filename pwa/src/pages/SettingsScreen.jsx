// [CAPA VISTA (pantalla) — solo dibuja; la lógica está en hooks/servicios.]
// Pestaña Ajustes: recorre data/settingsGroups.js y dibuja cada fila.
// - useSettingSwitch: props de los interruptores (Context o vibración).
// - useHistoryPanel: abre paneles con estado de historial, para que «atrás» los cierre.
import { useState } from 'react';
import { settingsGroups } from '../data/settingsGroups.js';
import useHistoryPanel from '../hooks/useHistoryPanel.js';
import useSettingSwitch from '../hooks/useSettingSwitch.js';
import Icon from '../components/Icon.jsx';
import SettingsLinkRow from '../components/SettingsLinkRow.jsx';
import SettingsSwitchRow from '../components/SettingsSwitchRow.jsx';

export default function SettingsScreen({ active }) {
  const [message, setMessage] = useState('');
  const { switchProps, vibrationSupported } = useSettingSwitch();
  const open = useHistoryPanel();

  return <div className="screen-scroll" hidden={!active}><div className="settings-page"><h1>Configuración</h1>
    {settingsGroups.map((group, groupIndex) => <section className="settings-section" key={group.title}><h2>{group.title}</h2><div className="settings-card">
      {groupIndex === 0 && <div className="profile-row"><span className="avatar">N</span><span><strong>Nicolás</strong><small>Modo demostración</small></span><span className="demo-label">DEMO</span></div>}
      {group.rows.map((row) => row.setting
        ? <SettingsSwitchRow key={row.label} {...row} switchProps={switchProps} vibrationSupported={vibrationSupported} />
        : <SettingsLinkRow key={row.label} {...row} opensPanel={Boolean(row.action)} onClick={() => (row.action ? open(row.action) : setMessage(row.message))} />)}
    </div></section>)}
    <button className="logout-button" onClick={() => setMessage('Esta demostración no usa cuentas: no hay una sesión que cerrar.')}><Icon name="log-out-outline" size={21} /><span>Cerrar sesión</span><Icon name="chevron-forward" size={15} /></button>
    {message && <section className="notice" role="status"><p>{message}</p><button className="text-button" onClick={() => setMessage('')}>Entendido</button></section>}
  </div></div>;
}
