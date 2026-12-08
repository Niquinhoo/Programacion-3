// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import { useState } from 'react';
import useVibration from '../hooks/useVibration.js';
import { parsePattern, VIBRATIONS } from '../services/vibration.js';
import ExpenseSheet from './ExpenseSheet.jsx';

// Dibuja el ritmo (desde 600 ms ocupa todo el ancho), útil también donde no se puede vibrar.
function PatternBar({ pattern }) {
  const total = pattern.reduce((sum, ms) => sum + ms, 0);
  return <span className="pattern-bar" aria-hidden="true" style={{ width: `${Math.min(100, Math.max(3, total / 6))}%` }}>
    {pattern.map((ms, index) => <span key={index} className={index % 2 ? 'pause' : 'pulse'} style={{ flexGrow: ms }} />)}
  </span>;
}

export default function VibrationLab({ onClose }) {
  const { supported, preview, stop } = useVibration();
  const [custom, setCustom] = useState('100, 50, 200');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  function run(label, pattern) {
    setError('');
    setStatus(preview(pattern) ? `Enviada: ${label} (${pattern.join(', ')} ms).` : `El navegador rechazó: ${label}.`);
  }

  function submit(event) {
    event.preventDefault();
    const result = parsePattern(custom);
    if (result.error) { setError(result.error); setStatus(''); return; }
    run('patrón propio', result.pattern);
  }

  return <ExpenseSheet title="Probar vibraciones" onClose={onClose}>
    <p className="muted lab-note">{supported
      ? 'Probá cada una en el teléfono. Si no sentís nada, revisá el modo silencio, No molestar y la vibración del sistema.'
      : 'Este navegador no admite vibración. Podés ver el ritmo de cada patrón, pero no probarlo.'}</p>
    <form noValidate className="lab-custom" data-vibration="none" onSubmit={submit}>
      <label className="field">Patrón propio (vibrar, pausa, vibrar…)<input inputMode="text" value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Ej.: 100, 50, 200" /></label>
      <div className="lab-actions">
        <button type="submit" className="button button-small" disabled={!supported}>Probar patrón</button>
        <button type="button" className="text-button" disabled={!supported} onClick={() => { stop(); setError(''); setStatus('Vibración detenida.'); }}>Detener</button>
      </div>
      {error && <p className="form-message" role="alert">{error}</p>}
    </form>
    <ul className="lab-list" data-vibration="none">{VIBRATIONS.map(({ id, label, pattern, use }) => <li key={id}>
      <span className="lab-info"><strong>{label}</strong><small>{use}</small><PatternBar pattern={pattern} /><code>{pattern.join(' · ')} ms</code></span>
      <button type="button" className="button button-small" disabled={!supported} aria-label={`Probar ${label}`} onClick={() => run(label, pattern)}>Probar</button>
    </li>)}</ul>
    <p className="lab-status" role="status">{status}</p>
  </ExpenseSheet>;
}
