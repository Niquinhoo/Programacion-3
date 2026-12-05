// Respuestas de error que comparten los pasos de la ruta.
import { json } from '../shared/http.js';

export function unavailable(error) {
  console.error('No se pudo controlar el acceso a la lectura con IA.', error);
  return json({ error: 'La lectura con IA no está disponible.', code: 'upstream' }, 503);
}
