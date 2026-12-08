// [CAPA UTILS (dominio) — funciones puras, sin red ni React; se prueban en Node.]
// Elige el motor. Primero el OCR local, gratis. La IA solo se consulta si la lectura local no es confiable
// (confianza menor a MIN_OCR_CONFIDENCE, sin total, total adivinado o sin comercio) o si el OCR falla.
// `ocr` devuelve { text, confidence }; `ai` devuelve una propuesta (fromAiReceipt) o null.
// `aiFailed` indica que se consultó a la IA y no hubo respuesta útil.
import { parseReceipt } from './parseReceipt.js';

export async function readTicket({ ocr, ai }) {
  let local = null;
  let confidence = null;
  let failure = null;
  try {
    const read = await ocr();
    confidence = read.confidence;
    local = parseReceipt(read.text, confidence);
  } catch (error) {
    failure = error;
  }
  if (local?.status === 'ok') return { result: local, engine: 'ocr', confidence };
  const remote = await ai(confidence);
  if (remote) return { result: remote, engine: 'ai', confidence };
  if (local) return { result: local, engine: 'ocr', confidence, aiFailed: true };
  throw failure;
}
