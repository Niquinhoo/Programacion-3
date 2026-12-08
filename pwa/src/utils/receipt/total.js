// [CAPA UTILS (dominio) — funciones puras, sin red ni React; se prueban en Node.]
// Busca el total del ticket. Devuelve { amount, guessed } o null.
import { amountsInLine } from './amount.js';
import { normalize } from './text.js';

const TOTAL_LINE = /\b(total|tota1|t0tal|importe|a\s+pagar|su\s+pago)\b/;
const NOT_TOTAL = /\b(sub\s*-?\s*total|subtot|items?|articulos|cant(idad)?|descuento|iva|vuelto|cambio|recargo)\b/;

export function findTotal(lines) {
  // El total suele estar al final: se recorre de abajo hacia arriba y gana la primera línea «TOTAL».
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = normalize(lines[i]);
    if (!TOTAL_LINE.test(line) || NOT_TOTAL.test(line)) continue;
    const here = amountsInLine(lines[i]);
    if (here.length) return { amount: here.at(-1), guessed: false };
    const next = lines[i + 1] && amountsInLine(lines[i + 1]);
    if (next?.length) return { amount: next.at(-1), guessed: false };
  }
  // Sin «TOTAL» legible: el monto más alto con signo $ o decimales es el candidato más probable.
  const candidates = lines.flatMap((line) => (/\$|\d[.,]\d{2}\b/.test(line) ? amountsInLine(line) : []));
  return candidates.length ? { amount: Math.max(...candidates), guessed: true } : null;
}
