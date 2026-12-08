// [CAPA SERVICIO — habla con el exterior (Firestore, Cloudinary, Worker, navegador). Sin JSX.]
// Único punto de la app que habla con Cloudinary. Sube con un preset unsigned:
// la PWA nunca usa la API Key ni el API Secret, que son privados.

const UPLOAD_ENDPOINT = 'https://api.cloudinary.com/v1_1';
const DELIVERY_PREFIX = 'https://res.cloudinary.com/';
const UPLOAD_TIMEOUT_MS = 30000;

// Vite incrusta las variables VITE_ al compilar. Se leen una por una a propósito: usar el objeto import.meta.env
// entero hace que Vite incruste TODAS las VITE_ en el bundle público, incluida cualquiera que no debería estar.
// Node (los tests) no tiene import.meta.env: por eso el try.
function buildTimeEnv() {
  try {
    return { VITE_CLOUDINARY_CLOUD_NAME: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME, VITE_CLOUDINARY_UPLOAD_PRESET: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET };
  } catch {
    return {};
  }
}

export function readCloudinaryConfig(env = buildTimeEnv()) {
  return {
    cloudName: (env.VITE_CLOUDINARY_CLOUD_NAME ?? '').trim(),
    uploadPreset: (env.VITE_CLOUDINARY_UPLOAD_PRESET ?? '').trim(),
  };
}

const defaults = readCloudinaryConfig();
export const isCloudinaryConfigured = Boolean(defaults.cloudName && defaults.uploadPreset);

// Error con código para que la pantalla decida qué ofrecer: reintentar o guardar el gasto sin comprobante.
function failure(code, message, extra = {}) {
  return Object.assign(new Error(message), { code }, extra);
}

// Sube el Blob y devuelve su secure_url. Si falla lanza un Error con `code`:
// not-configured, no-file, offline, aborted, timeout, network, http o invalid-response.
// fetch, env, online y timeoutMs existen para los tests; en la app toman los valores del navegador.
export async function uploadReceipt(blob, { signal, fetch: send = globalThis.fetch, env, online = globalThis.navigator?.onLine, timeoutMs = UPLOAD_TIMEOUT_MS } = {}) {
  const { cloudName, uploadPreset } = readCloudinaryConfig(env);
  if (!cloudName || !uploadPreset) throw failure('not-configured', 'Falta configurar Cloudinary: revisá VITE_CLOUDINARY_CLOUD_NAME y VITE_CLOUDINARY_UPLOAD_PRESET.');
  if (online === false) throw failure('offline', 'Sin conexión: el comprobante no se pudo subir. Podés reintentar o guardar el gasto sin comprobante.');
  if (!(blob instanceof Blob)) throw failure('no-file', 'Falta la imagen del comprobante.');
  if (signal?.aborted) throw failure('aborted', 'La subida del comprobante se canceló.');

  const form = new FormData();
  form.append('file', blob, blob.type === 'image/webp' ? 'receipt.webp' : 'receipt.jpg');
  form.append('upload_preset', uploadPreset);

  // La cancelación de la pantalla y el timeout cortan la misma petición.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  const interruption = () => {
    if (timedOut) return failure('timeout', 'La subida del comprobante tardó demasiado. Revisá la conexión e intentá de nuevo.');
    if (signal?.aborted) return failure('aborted', 'La subida del comprobante se canceló.');
    return null;
  };

  try {
    let response;
    try {
      response = await send(`${UPLOAD_ENDPOINT}/${encodeURIComponent(cloudName)}/image/upload`, { method: 'POST', body: form, signal: controller.signal });
    } catch (error) {
      throw interruption() ?? failure('network', 'No se pudo subir el comprobante. Revisá la conexión e intentá de nuevo.', { cause: error });
    }
    const data = await response.json().catch(() => null);
    const stopped = interruption();
    if (stopped) throw stopped;
    if (!response.ok) {
      const detail = data?.error?.message;
      throw failure('http', `Cloudinary rechazó el comprobante (error ${response.status}${detail ? `: ${detail}` : ''}).`, { status: response.status });
    }
    if (!data?.secure_url) throw failure('invalid-response', 'Cloudinary no devolvió la URL del comprobante.');
    return data.secure_url;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

// Pide a Cloudinary una versión WebP al tamaño de la pantalla: la transformación va justo después de /upload/.
// Con `height` recorta a esa medida exacta (miniatura cuadrada); sin él solo achica, nunca agranda.
// Las URLs que no son de Cloudinary se devuelven tal cual, y null queda en null.
export function getReceiptThumbnail(url, width, height) {
  if (typeof url !== 'string' || !url) return null;
  const size = Math.round(width);
  if (!url.startsWith(DELIVERY_PREFIX) || !(size > 0)) return url;
  const crop = height > 0 ? `c_fill,w_${size},h_${Math.round(height)}` : `c_limit,w_${size}`;
  return url.replace('/upload/', `/upload/${crop},q_auto,f_webp/`);
}

// Borrar en Cloudinary requiere una firma con el API Secret: la hace el Worker (worker/controllers/deleteReceipt.controller.js), no la PWA.
// El Worker solo borra comprobantes que ningún gasto de Firestore usa. Lanza un Error con `code`:
// offline, network, still-referenced (un gasto todavía lo usa: reintentar más tarde), not-configured o http.
export const DELETE_RECEIPT_ROUTE = '/api/receipts/delete';

export async function deleteReceipt(url, { fetch: send = globalThis.fetch, online = globalThis.navigator?.onLine } = {}) {
  if (online === false) throw failure('offline', 'Sin conexión: el comprobante se borrará cuando vuelva internet.');
  let response;
  try {
    response = await send(DELETE_RECEIPT_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) });
  } catch (error) {
    throw failure('network', 'No se pudo contactar al servidor para borrar el comprobante.', { cause: error });
  }
  const data = await response.json().catch(() => null);
  if (response.ok) return data?.result ?? 'ok';
  if (response.status === 409) throw failure('still-referenced', 'Un gasto todavía usa este comprobante.');
  // 404: el Worker no tiene la ruta (por ejemplo, `vite preview`); 503: faltan los secretos.
  if (response.status === 404 || response.status === 503) throw failure('not-configured', 'El borrado de comprobantes no está disponible en este servidor.', { status: response.status });
  throw failure('http', data?.error ?? `El servidor respondió ${response.status}.`, { status: response.status });
}
