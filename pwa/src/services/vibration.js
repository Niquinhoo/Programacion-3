// Único punto de la app que toca la Vibration API.
// Los patrones son milisegundos alternados: vibrar, pausa, vibrar…
export const VIBRATION_PATTERNS = {
  saved: [100], // un pulso
  removed: [80, 80, 80], // dos pulsos, para distinguirlo del guardado sin mirar la pantalla
};

// Safari (iPhone y escritorio) no implementa navigator.vibrate.
export function isVibrationSupported(target = globalThis.navigator) {
  return typeof target?.vibrate === 'function';
}

// Devuelve true si el navegador aceptó el pedido. No confirma que el equipo haya vibrado:
// puede no tener motor, estar en silencio o en «No molestar».
export function vibrate(pattern, target = globalThis.navigator) {
  if (!isVibrationSupported(target)) return false;
  try {
    return target.vibrate(pattern);
  } catch (error) {
    console.warn('No se pudo activar la vibración.', error);
    return false;
  }
}
