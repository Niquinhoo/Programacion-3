// ════════════════════════════════════════════════════════════════════════════
// CAPA CONTROLADOR — POST /api/receipts/delete
// Borra de Cloudinary el comprobante de un gasto eliminado.
//
// Un controlador recibe el pedido HTTP, encadena middlewares y servicios y
// arma la respuesta. No sabe CÓMO se firma ni cómo se consulta Firestore:
// eso es de los servicios.
//
//   handleDelete
//   ├── middlewares/requireEnv.js            0. ¿hay secretos de Cloudinary?  → 503
//   ├── services/cloudinary/publicId.js      1. URL → public_id (solo carpeta de comprobantes) → 400
//   ├── services/firestore/isReferenced.js   2. ¿algún gasto la usa todavía? → 409
//   └── services/cloudinary/destroy.js       3. borrado firmado (signature.js) → 200
//
// Por qué en el Worker: borrar en Cloudinary se firma con el API Secret, que
// nunca puede llegar al navegador. La ruta es pública (como la colección de
// Firestore); para que nadie borre comprobantes en uso, solo borra huérfanos.
// ════════════════════════════════════════════════════════════════════════════
import { requireEnv } from '../middlewares/requireEnv.js';
import { destroyReceipt } from '../services/cloudinary/destroy.js';
import { publicIdFromUrl } from '../services/cloudinary/publicId.js';
import { isReceiptReferenced } from '../services/firestore/isReferenced.js';
import { json } from '../utils/http.js';

const REQUIRED_ENV = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'FIREBASE_PROJECT_ID'];

// `send` = fetch inyectable: los tests pasan uno falso y no salen a internet.
export async function handleDelete(request, env, send = fetch) {
  const config = requireEnv(env, REQUIRED_ENV, 'El borrado de comprobantes no está configurado en el Worker.');
  if (config) return config.response;

  // 1. Validar entrada
  let body;
  try { body = await request.json(); } catch { return json({ error: 'El cuerpo debe ser JSON válido.', code: 'bad-request' }, 400); }
  const url = body?.url;
  const publicId = publicIdFromUrl(url, env.CLOUDINARY_CLOUD_NAME);
  if (!publicId) return json({ error: 'La URL no es un comprobante de ExpenseTracker.', code: 'bad-request' }, 400);

  // 2 y 3. Servicios externos: si cualquiera falla → 502
  try {
    if (await isReceiptReferenced(url, env, send)) return json({ error: 'Un gasto todavía usa este comprobante.', code: 'still-referenced' }, 409);
    const result = await destroyReceipt(publicId, env, send);
    return json({ result });
  } catch (error) {
    console.error('No se pudo borrar el comprobante.', error);
    return json({ error: 'No se pudo borrar el comprobante. Probá más tarde.', code: 'upstream' }, 502);
  }
}
