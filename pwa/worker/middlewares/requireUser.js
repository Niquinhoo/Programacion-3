// ════════════════════════════════════════════════════════════════════════════
// CAPA MIDDLEWARE — autenticación.
// Exige el header `Authorization: Bearer <ID token de Firebase>`.
//   ✔ token válido           → { uid }       (el controlador sigue)
//   ✘ falta o es inválido    → { response }  401 unauthorized
//   ✘ Google no responde     → { response }  503 upstream
// La verificación criptográfica la hace el servicio services/auth/verifyIdToken.js.
// ════════════════════════════════════════════════════════════════════════════
import { verifyIdToken } from '../services/auth/verifyIdToken.js';
import { json, unavailable } from '../utils/http.js';

export async function requireUser(request, env, send) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  let uid = null;
  try { uid = token ? await verifyIdToken(token, env.FIREBASE_PROJECT_ID, send) : null; } catch (error) { return { response: unavailable(error) }; }
  return uid ? { uid } : { response: json({ error: 'Falta una sesión válida.', code: 'unauthorized' }, 401) };
}
