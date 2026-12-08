// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio CLOUDINARY · destroyReceipt(): borrado firmado de una imagen.
// ════════════════════════════════════════════════════════════════════════════
// POST /image/destroy firmado. «not found» también cuenta como borrado: la imagen ya no está.
import { signParams } from './signature.js';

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
