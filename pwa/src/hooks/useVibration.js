// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
import { useCallback } from 'react';
import { useExpenses } from '../context/ExpensesContext.jsx';
import { isVibrationSupported, vibrate, VIBRATION_PATTERNS } from '../services/vibration.js';

// Combina el soporte del navegador con la preferencia guardada en este dispositivo.
// Llamar desde un gesto de la persona: el navegador lo exige.
export default function useVibration() {
  const { settings, updateSetting } = useExpenses();
  const supported = isVibrationSupported();
  const enabled = supported && settings.vibration;

  // Reproduce una variación del catálogo, si la persona tiene la vibración activada.
  const play = useCallback((id) => {
    if (enabled) vibrate(VIBRATION_PATTERNS[id]);
  }, [enabled]);

  function setEnabled(value) {
    updateSetting('vibration', value);
    // Al activarla se vibra una vez, para comprobar en el momento si el equipo responde.
    if (value) vibrate(VIBRATION_PATTERNS.saved);
  }

  return {
    supported,
    enabled,
    setEnabled,
    play,
    // Para el laboratorio: la prueba es un pedido explícito, así que no depende del ajuste.
    preview: (pattern) => vibrate(pattern),
    stop: () => vibrate(0),
  };
}
