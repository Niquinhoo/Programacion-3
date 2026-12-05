// Ruta POST /api/receipts/read: lee el ticket con un modelo de visión (Workers AI). Solo extrae datos: la PWA los valida.
//
//   index.js          ← handleRead: encadena los pasos; si uno falla, no se llama al modelo
//   ├── requireUser.js  1. ID token válido de Firebase (firebase/verifyIdToken.js)
//   ├── readJpeg.js     2. JPEG de hasta 1 MiB y 720 × 2560 px (jpegSize.js, limits.js)
//   ├── quota/          3. takeQuota: límite por minuto y tope de gasto
//   └── askModel.js     4. Workers AI con tiempo límite (fields.js) y toReceiptData()
//       → quota/        5. settleQuota: ajusta lo reservado al consumo real
import { neuronsFor } from '../quota/cost.js';
import { settleQuota, takeQuota } from '../quota/index.js';
import { json } from '../shared/http.js';
import { askModel, toReceiptData } from './askModel.js';
import { AI_TIMEOUT_MS } from './limits.js';
import { readJpeg } from './readJpeg.js';
import { requireUser } from './requireUser.js';
import { unavailable } from './responses.js';

export { FIELDS } from './fields.js';
export const READ_ROUTE = '/api/receipts/read';

const QUOTA_MESSAGES = {
  'rate-limited': 'Demasiadas lecturas seguidas. Esperá un minuto.',
  'budget-exhausted': 'Se alcanzó el tope de gasto de lectura con IA.',
};

export async function handleRead(request, env, send = fetch, timeoutMs = AI_TIMEOUT_MS) {
  if (request.method !== 'POST') return json({ error: 'Usá POST.' }, 405);
  const configured = env.AI && env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY;
  if (!configured) return json({ error: 'La lectura con IA no está configurada en el Worker.', code: 'not-configured' }, 503);

  const user = await requireUser(request, env, send);
  if (user.response) return user.response;
  const photo = await readJpeg(request);
  if (photo.response) return photo.response;

  const reserved = neuronsFor(photo.size);
  const now = Date.now();
  try {
    const denied = await takeQuota({ uid: user.uid, ip: request.headers.get('cf-connecting-ip') ?? 'unknown', neurons: reserved }, env, send, now);
    if (denied) return json({ error: QUOTA_MESSAGES[denied], code: denied }, 429);
  } catch (error) {
    return unavailable(error);
  }

  const ocr = request.headers.get('x-ocr-confidence');
  try {
    const { answers, usage } = await askModel(env.AI, photo.bytes, timeoutMs);
    // Si falla el ajuste queda la reserva, y la lectura igual se entrega.
    if (usage?.input_tokens) {
      await settleQuota({ reserved, tokens: usage.input_tokens }, env, send, now)
        .catch((error) => console.error('No se pudo ajustar la cuota al consumo real.', error));
    }
    const data = toReceiptData(answers);
    // Para calibrar umbrales y cuota: solo índices y consumo, sin datos del ticket. null = el OCR falló.
    console.log('Ticket leído con IA.', JSON.stringify({
      ocrConfidence: ocr ? Number(ocr) : null,
      aiConfidence: data.confidence,
      found: Object.keys(data.confidence).filter((key) => data[key] != null),
      reserved,
      usage: usage ?? null,
    }));
    return json({ data });
  } catch (error) {
    console.error('No se pudo leer el ticket con IA.', JSON.stringify({ ocrConfidence: ocr, reserved }), error);
    return json({ error: 'No se pudo leer el ticket.', code: 'upstream' }, 502);
  }
}
