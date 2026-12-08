// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Panel «Probar vibraciones»: patrón propio + lista de patrones de la app. Lógica en useVibrationLab.
import useVibrationLab from '../hooks/useVibrationLab.js';
import { VIBRATIONS } from '../services/vibration.js';
import ExpenseSheet from './ExpenseSheet.jsx';
import PatternBar from './PatternBar.jsx';

export default function VibrationLab({ onClose }) {
  const lab = useVibrationLab();
  const { supported } = lab;
  return <ExpenseSheet title="Probar vibraciones" onClose={onClose}>
    <p className="muted lab-note">{supported
      ? 'Probá cada una en el teléfono. Si no sentís nada, revisá el modo silencio, No molestar y la vibración del sistema.'
      : 'Este navegador no admite vibración. Podés ver el ritmo de cada patrón, pero no probarlo.'}</p>
    <form noValidate className="lab-custom" data-vibration="none" onSubmit={lab.submit}>
      <label className="field">Patrón propio (vibrar, pausa, vibrar…)<input inputMode="text" value={lab.custom} onChange={(event) => lab.setCustom(event.target.value)} placeholder="Ej.: 100, 50, 200" /></label>
      <div className="lab-actions">
        <button type="submit" className="button button-small" disabled={!supported}>Probar patrón</button>
        <button type="button" className="text-button" disabled={!supported} onClick={lab.halt}>Detener</button>
      </div>
      {lab.error && <p className="form-message" role="alert">{lab.error}</p>}
    </form>
    <ul className="lab-list" data-vibration="none">{VIBRATIONS.map(({ id, label, pattern, use }) => <li key={id}>
      <span className="lab-info"><strong>{label}</strong><small>{use}</small><PatternBar pattern={pattern} /><code>{pattern.join(' · ')} ms</code></span>
      <button type="button" className="button button-small" disabled={!supported} aria-label={`Probar ${label}`} onClick={() => lab.run(label, pattern)}>Probar</button>
    </li>)}</ul>
    <p className="lab-status" role="status">{lab.status}</p>
  </ExpenseSheet>;
}
