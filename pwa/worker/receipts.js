// Worker de STP4. Sirve la PWA (los archivos estáticos los atiende Cloudflare antes de llegar acá)
// y dos rutas propias: leer un ticket con IA y borrar de Cloudinary el comprobante de un gasto eliminado.
//
// Borrar en Cloudinary es una operación firmada con el API Secret, que nunca puede llegar al navegador.
// Por eso la firma se hace acá, con secretos del Worker (`wrangler secret put`), y no en la PWA.
//
// La ruta es pública, como la colección de Firestore (no hay Authentication en el proyecto). Para que nadie
// pueda borrar comprobantes en uso, solo acepta imágenes de la carpeta de comprobantes que ningún gasto
// de Firestore referencia: borra huérfanos, nunca el comprobante de un gasto que existe.

import { jpegSize, neuronsFor, settleQuota, takeQuota, verifyIdToken } from './quota.js';

export const DELETE_ROUTE = '/api/receipts/delete';
const RECEIPTS_FOLDER = 'expense-tracker/receipts/';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

// De la secure_url guardada en Firestore obtiene el public_id que pide Cloudinary.
// https://res.cloudinary.com/<cloud>/image/upload/v1700000000/expense-tracker/receipts/abc.jpg → expense-tracker/receipts/abc
// Devuelve null si la URL no es una imagen subida a ese cloud y a la carpeta de comprobantes.
export function publicIdFromUrl(url, cloudName) {
  if (typeof url !== 'string' || url.length > 500 || !cloudName) return null;
  const prefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  if (!url.startsWith(prefix)) return null;
  const path = url.slice(prefix.length).replace(/^v\d+\//, '');
  const publicId = path.replace(/\.[a-z0-9]+$/i, '');
  if (!publicId.startsWith(RECEIPTS_FOLDER) || publicId.length === RECEIPTS_FOLDER.length) return null;
  // Sin transformaciones, sin subir de carpeta y sin caracteres raros.
  if (!/^[\w\-/]+$/.test(publicId) || publicId.includes('..') || publicId.includes('//')) return null;
  return publicId;
}

// Firma de Cloudinary: parámetros ordenados alfabéticamente, unidos con &, más el API Secret, en SHA-1.
export async function signParams(params, apiSecret) {
  const text = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join('&') + apiSecret;
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// ¿Algún gasto de Firestore usa todavía esta URL? Consulta por REST. La colección es de lectura pública,
// así que no hace falta credencial; si se define FIREBASE_API_KEY (la API Key web, que es pública) se agrega.
export async function isReceiptReferenced(url, env, send = fetch) {
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents:runQuery${env.FIREBASE_API_KEY ? `?key=${encodeURIComponent(env.FIREBASE_API_KEY)}` : ''}`;
  const response = await send(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'expenses' }],
      where: { fieldFilter: { field: { fieldPath: 'receiptUrl' }, op: 'EQUAL', value: { stringValue: url } } },
      limit: 1,
    } }),
  });
  if (!response.ok) throw new Error(`Firestore respondió ${response.status}.`);
  const rows = await response.json();
  return Array.isArray(rows) && rows.some((row) => row.document);
}

// POST /image/destroy firmado. «not found» también cuenta como borrado: la imagen ya no está.
export async function destroyReceipt(publicId, env, send = fetch, now = Date.now()) {
  const params = { invalidate: 'true', public_id: publicId, timestamp: String(Math.floor(now / 1000)) };
  const form = new FormData();
  for (const [key, value] of Object.entries(params)) form.append(key, value);
  form.append('api_key', env.CLOUDINARY_API_KEY);
  form.append('signature', await signParams(params, env.CLOUDINARY_API_SECRET));
  const response = await send(`https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/image/destroy`, { method: 'POST', body: form });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`Cloudinary respondió ${response.status}: ${data?.error?.message ?? 'sin detalle'}.`);
  return data?.result; // 'ok' o 'not found'
}

export async function handleDelete(request, env, send = fetch) {
  if (request.method !== 'POST') return json({ error: 'Usá POST.' }, 405);
  const configured = env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET && env.FIREBASE_PROJECT_ID;
  if (!configured) return json({ error: 'El borrado de comprobantes no está configurado en el Worker.', code: 'not-configured' }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'El cuerpo debe ser JSON válido.', code: 'bad-request' }, 400); }
  const url = body?.url;
  const publicId = publicIdFromUrl(url, env.CLOUDINARY_CLOUD_NAME);
  if (!publicId) return json({ error: 'La URL no es un comprobante de ExpenseTracker.', code: 'bad-request' }, 400);

  try {
    if (await isReceiptReferenced(url, env, send)) return json({ error: 'Un gasto todavía usa este comprobante.', code: 'still-referenced' }, 409);
    const result = await destroyReceipt(publicId, env, send);
    return json({ result });
  } catch (error) {
    console.error('No se pudo borrar el comprobante.', error);
    return json({ error: 'No se pudo borrar el comprobante. Probá más tarde.', code: 'upstream' }, 502);
  }
}

// Lectura del ticket con un modelo de visión (Workers AI). Solo extrae datos: la PWA los valida.
// Exige un usuario de Firebase y pasa por los límites de worker/quota.js. Si algo de eso falla, no se llama al modelo.
export const READ_ROUTE = '/api/receipts/read';
export const AI_MODEL = '@cf/cloudflare/clairic-flash';
export const MAX_IMAGE_BYTES = 1024 * 1024;
// La PWA manda la foto en 720p (fitTicket). Limitar los píxeles acota los tokens que puede costar cada lectura.
export const MAX_SHORT_SIDE = 720;
export const MAX_LONG_SIDE = 2560;
const QUOTA_MESSAGES = {
  'rate-limited': 'Demasiadas lecturas seguidas. Esperá un minuto.',
  'budget-exhausted': 'Se alcanzó el tope de gasto de lectura con IA.',
};
// Clairic es un modelo de extracción: no recibe un prompt sino campos tipados. Cobra la imagen una vez por cada
// campo de primer nivel. Son 2, el máximo: el total va aparte para tener su propia confianza y el resto comparte
// un objeto. Si cambia la cantidad, actualizar IMAGE_COPIES en quota.js.
export const FIELDS = {
  amount: { type: 'number', decimals: 2, minimum: 0, instructions: 'Total final pagado de un ticket argentino (coma decimal). No es el subtotal, el IVA, el efectivo entregado ni el vuelto' },
  ticket: { type: 'object', instructions: 'Datos del ticket de compra argentino', properties: {
    title: { type: 'text', maxLength: 40, instructions: 'Nombre del comercio impreso en el ticket' },
    category: { type: 'enum', enum: ['Alimentos', 'Transporte', 'Servicios', 'Otros'], instructions: 'Categoría del gasto' },
    // Todo texto necesita largo máximo: sin él, una fecha con año de dos cifras dejó al modelo sin responder.
    date: { type: 'text', maxLength: 10, instructions: 'Fecha de la compra como DD/MM/AAAA' },
  } },
};

// Menor que los 15 s que espera la PWA: así el Worker llega a responder y a dejar registrado el fallo.
export const AI_TIMEOUT_MS = 10_000;

function withTimeout(promise, ms) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`El modelo no respondió en ${ms} ms.`)), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

export async function handleRead(request, env, send = fetch, timeoutMs = AI_TIMEOUT_MS) {
  if (request.method !== 'POST') return json({ error: 'Usá POST.' }, 405);
  const configured = env.AI && env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY;
  if (!configured) return json({ error: 'La lectura con IA no está configurada en el Worker.', code: 'not-configured' }, 503);
  const unavailable = (error) => {
    console.error('No se pudo controlar el acceso a la lectura con IA.', error);
    return json({ error: 'La lectura con IA no está disponible.', code: 'upstream' }, 503);
  };
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  let uid = null;
  try { uid = token ? await verifyIdToken(token, env.FIREBASE_PROJECT_ID, send) : null; } catch (error) { return unavailable(error); }
  if (!uid) return json({ error: 'Falta una sesión válida.', code: 'unauthorized' }, 401);
  if (request.headers.get('content-type') !== 'image/jpeg') return json({ error: 'Mandá la foto en JPEG.', code: 'bad-request' }, 415);
  // Se corta por el tamaño declarado antes de leer el cuerpo, y se vuelve a medir después.
  const tooLarge = () => json({ error: 'La foto es demasiado pesada.', code: 'too-large' }, 413);
  if (Number(request.headers.get('content-length')) > MAX_IMAGE_BYTES) return tooLarge();
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length) return json({ error: 'La foto está vacía.', code: 'bad-request' }, 400);
  if (bytes.length > MAX_IMAGE_BYTES) return tooLarge();
  const size = jpegSize(bytes);
  if (!size) return json({ error: 'La foto no es un JPEG válido.', code: 'bad-request' }, 400);
  if (Math.min(size.width, size.height) > MAX_SHORT_SIDE || Math.max(size.width, size.height) > MAX_LONG_SIDE) return tooLarge();

  const reserved = neuronsFor(size);
  const now = Date.now();
  try {
    const denied = await takeQuota({ uid, ip: request.headers.get('cf-connecting-ip') ?? 'unknown', neurons: reserved }, env, send, now);
    if (denied) return json({ error: QUOTA_MESSAGES[denied], code: denied }, 429);
  } catch (error) {
    return unavailable(error);
  }

  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  try {
    const { answers, usage } = await withTimeout(env.AI.run(AI_MODEL, {
      model: 'clairic-flash',
      state: '',
      images: [`data:image/jpeg;base64,${btoa(binary)}`],
      fields: FIELDS,
    }), timeoutMs);
    // Si falla el ajuste queda la reserva, y la lectura igual se entrega.
    if (usage?.input_tokens) {
      await settleQuota({ reserved, tokens: usage.input_tokens }, env, send, now)
        .catch((error) => console.error('No se pudo ajustar la cuota al consumo real.', error));
    }
    const { amount, ticket } = answers;
    const data = { amount: amount.value ?? null, confidence: { amount: amount.confidence ?? 0 } };
    for (const key of Object.keys(FIELDS.ticket.properties)) {
      data[key] = ticket.value?.[key] ?? null;
      data.confidence[key] = ticket.confidence ?? 0;
    }
    // Para calibrar umbrales y cuota: solo índices y consumo, sin datos del ticket. null = el OCR falló.
    const ocr = request.headers.get('x-ocr-confidence');
    console.log('Ticket leído con IA.', JSON.stringify({
      ocrConfidence: ocr ? Number(ocr) : null,
      aiConfidence: data.confidence,
      found: Object.keys(data.confidence).filter((key) => data[key] != null),
      reserved,
      usage: usage ?? null,
    }));
    return json({ data });
  } catch (error) {
    console.error('No se pudo leer el ticket con IA.', JSON.stringify({ ocrConfidence: request.headers.get('x-ocr-confidence'), reserved }), error);
    return json({ error: 'No se pudo leer el ticket.', code: 'upstream' }, 502);
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === DELETE_ROUTE) return handleDelete(request, env);
    if (pathname === READ_ROUTE) return handleRead(request, env);
    if (pathname.startsWith('/api/')) return json({ error: 'No encontrado.' }, 404);
    return env.ASSETS.fetch(request);
  },
};
