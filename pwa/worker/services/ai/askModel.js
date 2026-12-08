// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio IA · askModel(): llama a Workers AI · toReceiptData(): adapta la respuesta.
// ════════════════════════════════════════════════════════════════════════════
// Paso 4: la llamada a Workers AI, con tiempo límite. Devuelve { answers, usage } del modelo.
import { toBase64 } from '../../utils/encoding.js';
import { AI_MODEL, FIELDS } from './fields.js';

function withTimeout(promise, ms) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`El modelo no respondió en ${ms} ms.`)), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

export function askModel(ai, bytes, timeoutMs) {
  return withTimeout(ai.run(AI_MODEL, {
    model: 'clairic-flash',
    state: '',
    images: [`data:image/jpeg;base64,${toBase64(bytes)}`],
    fields: FIELDS,
  }), timeoutMs);
}

// Respuesta del modelo → { amount, title, category, date, confidence } que espera fromAiReceipt() en la PWA.
export function toReceiptData({ amount, ticket }) {
  const data = { amount: amount.value ?? null, confidence: { amount: amount.confidence ?? 0 } };
  for (const key of Object.keys(FIELDS.ticket.properties)) {
    data[key] = ticket.value?.[key] ?? null;
    data.confidence[key] = ticket.confidence ?? 0;
  }
  return data;
}
