// [CAPA UTILS (dominio) — funciones puras, sin red ni React; se prueban en Node.]
// Primera fecha DD/MM/AA(AA) del texto, normalizada a DD/MM/AAAA.
import { fixDigits } from './text.js';

export function findDate(text) {
  const match = fixDigits(text).match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/);
  if (!match) return null;
  const [, day, month, year] = match.map(Number);
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year < 100 ? 2000 + year : year}`;
}
