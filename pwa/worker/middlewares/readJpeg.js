// ════════════════════════════════════════════════════════════════════════════
// CAPA MIDDLEWARE — validación del cuerpo (la foto del ticket).
// Acepta solo un JPEG de hasta 1 MiB y 720 × 2560 px (config/limits.js).
//   ✔ foto válida  → { bytes, size }
//   ✘ inválida     → { response }  400 / 413 / 415
// Se corta por el tamaño declarado ANTES de leer el cuerpo y se vuelve a medir
// después, porque content-length lo manda el cliente y puede mentir.
// ════════════════════════════════════════════════════════════════════════════
import { MAX_IMAGE_BYTES, MAX_LONG_SIDE, MAX_SHORT_SIDE } from '../config/limits.js';
import { json } from '../utils/http.js';
import { jpegSize } from '../utils/jpegSize.js';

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
