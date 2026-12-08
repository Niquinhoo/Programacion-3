// [CAPA UTILS (dominio) — funciones puras, sin red ni React; se prueban en Node.]
// Busca el nombre del comercio en las primeras líneas del ticket.
import { normalize, titleCase } from './text.js';

const NOT_TITLE = /(cuit|c\.u\.i\.t|i\.?v\.?a|ing(resos)?\.?\s*br|inicio|fecha|hora|ticket|tique|factura|comprobante|nro|n[°º]|tel|consumidor|responsable|monotribut|www|@|domicilio|caja|cajero|punto de venta|p\.v)/;

export function findMerchant(lines) {
  for (const line of lines.slice(0, 8)) {
    // Una línea con precio es un producto, no el comercio.
    // El OCR a veces lee la coma decimal como espacio («2.500 00»): también cuenta como precio.
    if (/\$|\d[.,]\d{2}|\d{1,3}\.\d{3}|\d[.,\s]\d{2}\s*$/.test(line)) continue;
    const clean = line.replace(/[^\p{L}\d\s&.'-]/gu, ' ').replace(/\s+/g, ' ').trim();
    const letters = (clean.match(/\p{L}/gu) || []).length;
    if (letters < 3 || letters / clean.replace(/\s/g, '').length < 0.6) continue;
    if (NOT_TITLE.test(normalize(clean))) continue;
    return titleCase(clean).slice(0, 40).trim();
  }
  return null;
}
