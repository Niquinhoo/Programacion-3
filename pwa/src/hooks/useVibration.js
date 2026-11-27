import { useExpenses } from '../context/ExpensesContext.jsx';
import { isVibrationSupported, vibrate, VIBRATION_PATTERNS } from '../services/vibration.js';

// Combina el soporte del navegador con la preferencia guardada en este dispositivo.
// Llamar a las confirmaciones desde un gesto de la persona: el navegador lo exige.
export default function useVibration() {
  const { settings, updateSetting } = useExpenses();
  const supported = isVibrationSupported();
  const enabled = supported && settings.vibration;

  function confirm(pattern) {
    if (enabled) vibrate(pattern);
  }

  function setEnabled(value) {
    updateSetting('vibration', value);
    // Al activarla se vibra una vez, para comprobar en el momento si el equipo responde.
    if (value) vibrate(VIBRATION_PATTERNS.saved);
  }

  return {
    supported,
    enabled,
    setEnabled,
    confirmSaved: () => confirm(VIBRATION_PATTERNS.saved),
    confirmRemoved: () => confirm(VIBRATION_PATTERNS.removed),
  };
}
