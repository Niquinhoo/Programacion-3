// ════════════════════════════════════════════════════════════════════════════
// CAPA MIDDLEWARE — se ejecuta ANTES de la lógica del controlador y puede
// cortar el pedido. Convención de los middlewares de este Worker:
//   devuelven null / { datos }  → el pedido sigue
//   devuelven { response }      → el controlador responde eso y termina
//
// requireEnv: ¿el Worker tiene las variables y secretos que necesita la ruta?
// Si falta alguno → 503 not-configured (no es culpa del cliente).
// ════════════════════════════════════════════════════════════════════════════
import { json } from '../utils/http.js';

export function requireEnv(env, keys, message) {
  const missing = keys.some((key) => !env[key]);
  return missing ? { response: json({ error: message, code: 'not-configured' }, 503) } : null;
}
