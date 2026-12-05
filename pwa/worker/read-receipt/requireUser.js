// Paso 1: un ID token válido de Firebase. Devuelve { uid } o { response } con el error para el cliente.
import { verifyIdToken } from '../firebase/verifyIdToken.js';
import { json } from '../shared/http.js';
import { unavailable } from './responses.js';

export async function requireUser(request, env, send) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  let uid = null;
  try { uid = token ? await verifyIdToken(token, env.FIREBASE_PROJECT_ID, send) : null; } catch (error) { return { response: unavailable(error) }; }
  return uid ? { uid } : { response: json({ error: 'Falta una sesión válida.', code: 'unauthorized' }, 401) };
}
