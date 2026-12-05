// Paso 2: una foto JPEG chica. Devuelve { bytes, size } o { response }.
// Se corta por el tamaño declarado antes de leer el cuerpo y se vuelve a medir después,
// porque content-length lo manda el cliente.
import { json } from '../shared/http.js';
import { jpegSize } from './jpegSize.js';
import { MAX_IMAGE_BYTES, MAX_LONG_SIDE, MAX_SHORT_SIDE } from './limits.js';

export async function readJpeg(request) {
  if (request.headers.get('content-type') !== 'image/jpeg') return { response: json({ error: 'Mandá la foto en JPEG.', code: 'bad-request' }, 415) };
  const tooLarge = { response: json({ error: 'La foto es demasiado pesada.', code: 'too-large' }, 413) };
  if (Number(request.headers.get('content-length')) > MAX_IMAGE_BYTES) return tooLarge;
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length) return { response: json({ error: 'La foto está vacía.', code: 'bad-request' }, 400) };
  if (bytes.length > MAX_IMAGE_BYTES) return tooLarge;
  const size = jpegSize(bytes);
  if (!size) return { response: json({ error: 'La foto no es un JPEG válido.', code: 'bad-request' }, 400) };
  if (Math.min(size.width, size.height) > MAX_SHORT_SIDE || Math.max(size.width, size.height) > MAX_LONG_SIDE) return tooLarge;
  return { bytes, size };
}
