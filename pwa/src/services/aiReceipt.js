// [CAPA SERVICIO — habla con el exterior (Firestore, Cloudinary, Worker, navegador). Sin JSX.]
// Lectura del ticket con el modelo de visión del Worker. Nunca lanza: devuelve null
// (sin conexión, sin sesión, sin cuota, demora o respuesta inútil) y la app se queda con la lectura de Tesseract.
import { fromAiReceipt } from '../utils/receipt/index.js';

export async function readReceiptWithAi(jpeg, { getToken, ocrConfidence, send = fetch }) {
  try {
    const token = await getToken();
    if (!token) return null;
    const response = await send('/api/receipts/read', { method: 'POST', headers: { 'content-type': 'image/jpeg', authorization: `Bearer ${token}`, 'x-ocr-confidence': String(ocrConfidence ?? '') }, body: jpeg, signal: AbortSignal.timeout(15000) });
    if (!response.ok) return null;
    return fromAiReceipt((await response.json()).data);
  } catch (error) {
    console.warn('No se pudo leer el ticket con IA.', error);
    return null;
  }
}
