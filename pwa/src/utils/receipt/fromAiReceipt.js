// [CAPA UTILS (dominio) — funciones puras, sin red ni React; se prueban en Node.]
// Motor 2: respuesta del modelo de visión del Worker → la misma propuesta que devuelve parseReceipt.
import { categories } from '../../data/categories.js';
import { toAmountInput } from './amount.js';
import { guessCategory } from './category.js';
import { findDate } from './date.js';

// El total tiene confianza propia. La del comercio es la del objeto completo, que da valores bajos aun cuando acierta.
// shortcut: umbrales calibrados con dos fotos sintéticas; ajustarlos con tickets reales.
const MIN_AI_CONFIDENCE = { amount: 0.8, title: 0.4 };

// data: { title, amount, date, category, confidence }. null = sin un total válido: se usa el OCR local.
export function fromAiReceipt(data) {
  const amount = typeof data?.amount === 'number' ? Math.round(data.amount * 100) / 100 : NaN;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const title = (typeof data.title === 'string' && data.title.trim().slice(0, 40).trim()) || null;
  // El modelo devuelve la fecha como DD/MM/AAAA o como AAAA/MM/DD.
  const date = typeof data.date === 'string' ? data.date.replace(/^(\d{4})[-/](\d{2})[-/](\d{2})$/, '$3/$2/$1') : '';
  const reasons = [];
  if (!(data.confidence?.amount >= MIN_AI_CONFIDENCE.amount)) reasons.push('amount-guessed');
  if (!title || !(data.confidence?.title >= MIN_AI_CONFIDENCE.title)) reasons.push('no-title');
  return {
    status: reasons.length ? 'review' : 'ok',
    reasons,
    title,
    amount,
    amountText: toAmountInput(amount),
    category: categories.includes(data.category) ? data.category : guessCategory(title ?? ''),
    date: findDate(date),
  };
}
