// ════════════════════════════════════════════════════════════════════════════
// CAPA CONTROLADOR — POST /api/receipts/read
// Lee un ticket con un modelo de visión (Workers AI). Solo extrae datos: la PWA
// los valida antes de guardar. Si un paso falla, NO se llama al modelo (no se gasta).
//
//   handleRead
//   ├── middlewares/requireEnv.js       0. ¿hay IA y cuenta de servicio?   → 503
//   ├── middlewares/requireUser.js      1. ID token de Firebase válido     → 401
//   ├── middlewares/readJpeg.js         2. JPEG ≤ 1 MiB y ≤ 720 × 2560 px  → 400/413/415
//   ├── services/quota/quota.js         3. takeQuota: límite/minuto y tope → 429
//   ├── services/ai/askModel.js         4. Workers AI con tiempo límite    → 502
//   └── services/quota/quota.js         5. settleQuota: ajusta la reserva al consumo real
// ════════════════════════════════════════════════════════════════════════════
import { AI_TIMEOUT_MS } from '../config/limits.js';
import { readJpeg } from '../middlewares/readJpeg.js';
import { requireEnv } from '../middlewares/requireEnv.js';
import { requireUser } from '../middlewares/requireUser.js';
import { askModel, toReceiptData } from '../services/ai/askModel.js';
import { neuronsFor } from '../services/quota/cost.js';
import { settleQuota, takeQuota } from '../services/quota/quota.js';
import { json, unavailable } from '../utils/http.js';

const REQUIRED_ENV = ['AI', 'FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'];

const QUOTA_MESSAGES = {
  'rate-limited': 'Demasiadas lecturas seguidas. Esperá un minuto.',
  'budget-exhausted': 'Se alcanzó el tope de gasto de lectura con IA.',
};

// `send` y `timeoutMs` son inyectables para los tests.
export async function handleRead(request, env, send = fetch, timeoutMs = AI_TIMEOUT_MS) {
  // 0-2. Middlewares: cada uno puede cortar con { response }
  const config = requireEnv(env, REQUIRED_ENV, 'La lectura con IA no está configurada en el Worker.');
  if (config) return config.response;
  const user = await requireUser(request, env, send);
  if (user.response) return user.response;
  const photo = await readJpeg(request);
  if (photo.response) return photo.response;

  // 3. Reservar cuota con el costo estimado según el tamaño de la foto
  const reserved = neuronsFor(photo.size);
  const now = Date.now();
  try {
    const denied = await takeQuota({ uid: user.uid, ip: request.headers.get('cf-connecting-ip') ?? 'unknown', neurons: reserved }, env, send, now);
    if (denied) return json({ error: QUOTA_MESSAGES[denied], code: denied }, 429);
  } catch (error) {
    return unavailable(error);
  }

  // 4-5. Llamar al modelo y ajustar la cuota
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
