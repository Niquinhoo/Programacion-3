// [CAPA UTILS (dominio) — funciones puras, sin red ni React; se prueban en Node.]
// Adivina la categoría por palabras clave del ticket. Sin coincidencias, «Otros».
import { normalize } from './text.js';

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
