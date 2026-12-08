// [CAPA SERVICIO — habla con el exterior (Firestore, Cloudinary, Worker, navegador). Sin JSX.]
// Único punto de la app que toca la Vibration API.
// Los patrones son milisegundos alternados: vibrar, pausa, vibrar…
// La API no permite elegir la intensidad: las variaciones salen de la duración y el ritmo.
export const VIBRATIONS = [
  // En uso en la app.
  { id: 'tap', label: 'Toque', pattern: [30], use: 'Botones en general' },
  { id: 'select', label: 'Selección', pattern: [20], use: 'Filtros y categorías' },
  { id: 'navigate', label: 'Navegación', pattern: [50], use: 'Cambiar de sección' },
  { id: 'open', label: 'Apertura', pattern: [20, 40, 60], use: 'Abrir un panel o un detalle' },
  { id: 'close', label: 'Cierre', pattern: [60, 40, 20], use: 'Volver o cerrar un panel' },
  { id: 'warning', label: 'Advertencia', pattern: [200], use: 'Tocar «Eliminar gasto»' },
  { id: 'saved', label: 'Guardado', pattern: [100], use: 'Gasto guardado' },
  { id: 'removed', label: 'Eliminado', pattern: [80, 80, 80], use: 'Gasto eliminado' },
  { id: 'error', label: 'Error', pattern: [60, 40, 60, 40, 60], use: 'Formulario con datos inválidos o comprobante sin subir' },
  // Escáner de tickets: pulsos cortos para no distraer mientras se apunta la cámara.
  { id: 'framed', label: 'Encuadre listo', pattern: [12, 30, 12], use: 'El ticket quedó bien encuadrado y nítido' },
  { id: 'capture', label: 'Disparo', pattern: [15], use: 'Se tomó la foto del ticket' },
  { id: 'scanned', label: 'Ticket leído', pattern: [30, 60, 30], use: 'El OCR completó el gasto' },
  { id: 'review', label: 'Revisar', pattern: [70, 50, 25], use: 'El OCR leyó el ticket con dudas: hay que revisar' },
  { id: 'scanFailed', label: 'Lectura fallida', pattern: [90, 50, 90], use: 'Foto rechazada o ticket ilegible' },
  // Solo para explorar en el laboratorio.
  { id: 'minimum', label: 'Mínima', pattern: [10], use: 'Buscar el pulso más corto que se siente' },
  { id: 'long', label: 'Larga', pattern: [500], use: 'Un pulso sostenido' },
  { id: 'heartbeat', label: 'Latido', pattern: [40, 100, 40, 400, 40, 100, 40], use: 'Dos golpes dobles' },
  { id: 'soft', label: 'Zumbido cortado', pattern: [8, 12, 8, 12, 8, 12, 8, 12, 8, 12, 8, 12, 8], use: 'Probar si se percibe más suave' },
  { id: 'rising', label: 'Creciente', pattern: [20, 80, 40, 80, 80, 80, 160], use: 'Pulsos cada vez más largos' },
  { id: 'sos', label: 'SOS', pattern: [100, 100, 100, 100, 100, 300, 300, 100, 300, 100, 300, 300, 100, 100, 100, 100, 100], use: 'Ritmo largo y reconocible' },
];

export const VIBRATION_PATTERNS = Object.fromEntries(VIBRATIONS.map(({ id, pattern }) => [id, pattern]));

const MAX_VALUES = 20;
const MAX_MS = 2000;

// Convierte «100, 50, 200» en un patrón, con límites propios de la app.
export function parsePattern(text) {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Escribí al menos un tiempo en milisegundos.' };
  if (parts.length > MAX_VALUES) return { error: `Usá como máximo ${MAX_VALUES} tiempos.` };
  const pattern = parts.map(Number);
  if (!parts.every((part) => /^\d+$/.test(part)) || pattern.some((ms) => ms > MAX_MS)) {
    return { error: `Usá números enteros entre 0 y ${MAX_MS}, separados por comas.` };
  }
  if (!pattern.some((ms, index) => index % 2 === 0 && ms > 0)) return { error: 'Al menos un tiempo de vibración tiene que ser mayor que cero.' };
  return { pattern };
}

// Safari (iPhone y escritorio) no implementa navigator.vibrate.
export function isVibrationSupported(target = globalThis.navigator) {
  return typeof target?.vibrate === 'function';
}

// Devuelve true si el navegador aceptó el pedido. No confirma que el equipo haya vibrado:
// puede no tener motor, estar en silencio o en «No molestar».
// Cada llamada reemplaza al patrón que se esté reproduciendo; con 0 se detiene.
export function vibrate(pattern, target = globalThis.navigator) {
  if (!isVibrationSupported(target)) return false;
  try {
    return target.vibrate(pattern);
  } catch (error) {
    console.warn('No se pudo activar la vibración.', error);
    return false;
  }
}
