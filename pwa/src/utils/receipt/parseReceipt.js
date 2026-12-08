// [CAPA UTILS (dominio) — funciones puras, sin red ni React; se prueban en Node.]
// Motor 1: texto del OCR local → propuesta de gasto. Usa un buscador por campo.
import { toAmountInput } from './amount.js';
import { guessCategory } from './category.js';
import { findDate } from './date.js';
import { findMerchant } from './merchant.js';
import { findTotal } from './total.js';

// Índice de confianza de Tesseract (0 a 100) a partir del cual no hace falta la IA.
export const MIN_OCR_CONFIDENCE = 80;

// status: «ok» se puede guardar tal cual; «review» hay datos dudosos; «failed» no se encontró el total.
export function parseReceipt(text, confidence = 100) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const total = findTotal(lines);
  const title = findMerchant(lines);
  const date = findDate(text);
  const reasons = [];
  if (!total) return { status: 'failed', reasons: ['no-total'], title, amount: null, amountText: '', category: guessCategory(text), date };
  if (total.guessed) reasons.push('amount-guessed');
  if (!title) reasons.push('no-title');
  if (confidence < MIN_OCR_CONFIDENCE) reasons.push('low-confidence');
  return {
    status: reasons.length ? 'review' : 'ok',
    reasons,
    title,
    amount: total.amount,
    amountText: toAmountInput(total.amount),
    category: guessCategory(text),
    date,
  };
}
