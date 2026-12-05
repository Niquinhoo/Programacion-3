// Ruta POST /api/receipts/delete: borra de Cloudinary el comprobante de un gasto eliminado.
//
//   index.js          ← handleDelete: valida el pedido y encadena los pasos
//   ├── publicId.js     1. la URL → public_id, solo si es de la carpeta de comprobantes
//   ├── isReferenced.js 2. ¿algún gasto de Firestore la usa todavía? Si sí, 409
//   └── destroy.js      3. borrado firmado en Cloudinary
//       └── signature.js   firma SHA-1 con el API Secret
//
// Borrar en Cloudinary es una operación firmada con el API Secret, que nunca puede llegar al navegador.
// Por eso la firma se hace acá, con secretos del Worker (`wrangler secret put`), y no en la PWA.
// La ruta es pública, como la colección de Firestore. Para que nadie pueda borrar comprobantes en uso,
// solo borra huérfanos: nunca el comprobante de un gasto que existe.
import { json } from '../shared/http.js';
import { destroyReceipt } from './destroy.js';
import { isReceiptReferenced } from './isReferenced.js';
import { publicIdFromUrl } from './publicId.js';

export { destroyReceipt, isReceiptReferenced, publicIdFromUrl };
export { signParams } from './signature.js';
export const DELETE_ROUTE = '/api/receipts/delete';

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
