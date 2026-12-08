// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Laboratorio de vibraciones: prueba patrones predefinidos o uno escrito a mano y reporta el resultado.
import { useState } from 'react';
import useVibration from './useVibration.js';
import { parsePattern } from '../services/vibration.js';

export default function useVibrationLab() {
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

  function halt() {
    stop();
    setError('');
    setStatus('Vibración detenida.');
  }

  return { supported, custom, setCustom, status, error, run, submit, halt };
}
