// Worker de STP4. Sirve la PWA (los archivos estáticos los atiende Cloudflare antes de llegar acá)
// y una sola ruta propia: borrar de Cloudinary el comprobante de un gasto eliminado.
//
// Borrar en Cloudinary es una operación firmada con el API Secret, que nunca puede llegar al navegador.
// Por eso la firma se hace acá, con secretos del Worker (`wrangler secret put`), y no en la PWA.
//
// La ruta es pública, como la colección de Firestore (no hay Authentication en el proyecto). Para que nadie
// pueda borrar comprobantes en uso, solo acepta imágenes de la carpeta de comprobantes que ningún gasto
// de Firestore referencia: borra huérfanos, nunca el comprobante de un gasto que existe.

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

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === DELETE_ROUTE) return handleDelete(request, env);
    if (pathname.startsWith('/api/')) return json({ error: 'No encontrado.' }, 404);
    return env.ASSETS.fetch(request);
  },
};
