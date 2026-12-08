// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio CLOUDINARY · signParams(): firma SHA-1 con el API Secret.
// ════════════════════════════════════════════════════════════════════════════
// Firma de Cloudinary: parámetros ordenados alfabéticamente, unidos con &, más el API Secret, en SHA-1.
export async function signParams(params, apiSecret) {
  const text = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join('&') + apiSecret;
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
