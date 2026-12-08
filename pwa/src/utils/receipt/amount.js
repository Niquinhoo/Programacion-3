// [CAPA UTILS (dominio) — funciones puras, sin red ni React; se prueban en Node.]
// Montos argentinos: punto de miles y coma decimal, aunque el OCR los mezcle.
import { fixDigits } from './text.js';

// Montos con separador de miles (12.345,67) o sin él (12345,67 / 12345.67 / 12345).
const AMOUNT = /\$?\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?![\d])/g;

export function parseAmount(raw) {
  const text = raw.replace(/\s/g, '');
  if (!/^\d[\d.,]*$/.test(text)) return null;
  const lastSep = Math.max(text.lastIndexOf(','), text.lastIndexOf('.'));
  let value;
  if (lastSep === -1) value = Number(text);
  else {
    const decimals = text.length - lastSep - 1;
    const hasBoth = text.includes(',') && text.includes('.');
    // Con 1 o 2 dígitos después del último separador es la parte decimal; con 3, son miles.
    if (decimals <= 2 || hasBoth) value = Number(`${text.slice(0, lastSep).replace(/[.,]/g, '')}.${text.slice(lastSep + 1)}`);
    else value = Number(text.replace(/[.,]/g, ''));
  }
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : null;
}

export function amountsInLine(line) {
  return [...fixDigits(line).matchAll(AMOUNT)].map((match) => parseAmount(match[1])).filter((value) => value != null);
}

// Para el campo del formulario: sin miles y con coma decimal, como pide validateExpense.
export const toAmountInput = (amount) => (Number.isInteger(amount) ? String(amount) : amount.toFixed(2).replace('.', ','));
