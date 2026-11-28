// Convierte el texto que devuelve el OCR de un ticket argentino en una propuesta de gasto.
// Es una propuesta: la persona siempre revisa y confirma antes de guardar.
import { categories } from '../data/categories.js';

const normalize = (value) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Confusiones típicas del OCR dentro de los números.
// Solo se corrigen letras pegadas a dígitos, para no convertir «Total» en «T0ta1».
const fixDigits = (value) => value
  .replace(/(?<=[\d.,])[Oo]|[Oo](?=[.,]?\d)/g, '0')
  .replace(/(?<=[\d.,])[Il|]|[Il|](?=[.,]?\d)/g, '1')
  .replace(/S(?=\d)/g, '$');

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

const TOTAL_LINE = /\b(total|tota1|t0tal|importe|a\s+pagar|su\s+pago)\b/;
const NOT_TOTAL = /\b(sub\s*-?\s*total|subtot|items?|articulos|cant(idad)?|descuento|iva|vuelto|cambio|recargo)\b/;
const NOT_TITLE = /(cuit|c\.u\.i\.t|i\.?v\.?a|ing(resos)?\.?\s*br|inicio|fecha|hora|ticket|tique|factura|comprobante|nro|n[°º]|tel|consumidor|responsable|monotribut|www|@|domicilio|caja|cajero|punto de venta|p\.v)/;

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

const titleCase = (value) => value.toLowerCase().replace(/(^|[\s.-])(\p{L})/gu, (_, sep, letter) => sep + letter.toUpperCase());

export function findMerchant(lines) {
  for (const line of lines.slice(0, 8)) {
    // Una línea con precio es un producto, no el comercio.
    // El OCR a veces lee la coma decimal como espacio («2.500 00»): también cuenta como precio.
    if (/\$|\d[.,]\d{2}|\d{1,3}\.\d{3}|\d[.,\s]\d{2}\s*$/.test(line)) continue;
    const clean = line.replace(/[^\p{L}\d\s&.'-]/gu, ' ').replace(/\s+/g, ' ').trim();
    const letters = (clean.match(/\p{L}/gu) || []).length;
    if (letters < 3 || letters / clean.replace(/\s/g, '').length < 0.6) continue;
    if (NOT_TITLE.test(normalize(clean))) continue;
    return titleCase(clean).slice(0, 40).trim();
  }
  return null;
}

const CATEGORY_WORDS = {
  Alimentos: ['super', 'supermercado', 'mercado', 'hiper', 'carrefour', 'coto', 'dia', 'jumbo', 'disco', 'vea', 'changomas', 'chango', 'almacen', 'autoservicio', 'verduleria', 'panaderia', 'carniceria', 'fiambreria', 'dietetica', 'restaurante', 'restaurant', 'resto', 'cafe', 'cafeteria', 'bar', 'parrilla', 'pizzeria', 'heladeria', 'kiosco', 'mcdonald', 'burger', 'rappi', 'pedidosya', 'alimentos', 'bebidas'],
  Transporte: ['ypf', 'shell', 'axion', 'puma', 'combustible', 'nafta', 'gasoil', 'diesel', 'sube', 'uber', 'cabify', 'didi', 'taxi', 'remis', 'peaje', 'autopista', 'estacionamiento', 'cochera', 'parking', 'tren', 'colectivo', 'subte'],
  Servicios: ['edenor', 'edesur', 'metrogas', 'naturgy', 'aysa', 'telecom', 'personal', 'movistar', 'claro', 'fibertel', 'telecentro', 'internet', 'electricidad', 'luz', 'gas', 'agua', 'netflix', 'spotify', 'abono', 'expensas', 'seguro'],
};

export function guessCategory(text) {
  const words = new Set(normalize(text).split(/[^a-z0-9]+/));
  let best = { category: 'Otros', hits: 0 };
  for (const [category, keywords] of Object.entries(CATEGORY_WORDS)) {
    const hits = keywords.filter((word) => words.has(word)).length;
    if (hits > best.hits) best = { category, hits };
  }
  return best.category;
}

export function findDate(text) {
  const match = fixDigits(text).match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/);
  if (!match) return null;
  const [, day, month, year] = match.map(Number);
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year < 100 ? 2000 + year : year}`;
}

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

// El total tiene confianza propia. La del comercio es la del objeto completo, que da valores bajos aun cuando acierta.
// shortcut: umbrales calibrados con dos fotos sintéticas; ajustarlos con tickets reales.
const MIN_AI_CONFIDENCE = { amount: 0.8, title: 0.4 };

// Convierte la respuesta del modelo de visión ({ title, amount, date, category, confidence }) en la misma
// propuesta que devuelve parseReceipt. null = sin un total válido: se usa el OCR local.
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

// Primero el OCR local, gratis. La IA solo se consulta si la lectura local no es confiable
// (confianza menor a MIN_OCR_CONFIDENCE, sin total, total adivinado o sin comercio) o si el OCR falla.
// `ocr` devuelve { text, confidence }; `ai` devuelve una propuesta o null.
// `aiFailed` indica que se consultó a la IA y no hubo respuesta útil.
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
