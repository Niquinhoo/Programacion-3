// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio FIRESTORE · incrementCounters(): contadores atómicos de la cuota.
// ════════════════════════════════════════════════════════════════════════════
// Contadores de la colección `aiQuota` en Firestore, por REST y con la cuenta de servicio del Worker.
import { serviceAccountToken } from '../auth/serviceAccount.js';

// Suma a varios contadores en un solo commit atómico y devuelve los totales ya actualizados.
export async function incrementCounters(counters, env, send, now) {
  const database = `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)`;
  const response = await send(`https://firestore.googleapis.com/v1/${database}/documents:commit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await serviceAccountToken(env, send, now)}` },
    body: JSON.stringify({ writes: counters.map(({ id, by, ttl }) => ({
      // expiresAt permite borrar los contadores viejos con una política TTL de Firestore.
      update: { name: `${database}/documents/aiQuota/${id}`, fields: { expiresAt: { timestampValue: new Date(now + ttl).toISOString() } } },
      updateMask: { fieldPaths: ['expiresAt'] },
      updateTransforms: [{ fieldPath: 'count', increment: { integerValue: String(by) } }],
    })) }),
  });
  if (!response.ok) throw new Error(`Firestore respondió ${response.status} al contar la cuota.`);
  return (await response.json()).writeResults.map((result) => Number(result.transformResults[0].integerValue));
}
