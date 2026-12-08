// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio CUOTA · precios y neuronsFor(): costo estimado de una lectura.
// ════════════════════════════════════════════════════════════════════════════
// Precio de Workers AI (clairic-flash) y costo estimado de una lectura antes de llamar al modelo.

export const RATE_LIMIT_PER_MINUTE = 10;
export const FREE_NEURONS_PER_DAY = 10_000;
export const NEURONS_PER_TOKEN = 9091 / 1_000_000; // clairic-flash: 9.091 neuronas por millón de tokens.
// US$0,50 de excedente por mes, a US$0,011 cada 1.000 neuronas.
export const MONTHLY_OVERAGE_NEURONS = Math.floor((0.5 / 0.011) * 1000);
// Margen para el esquema de campos, que también se cobra como tokens de entrada.
const SCHEMA_TOKENS = 500;
// El modelo cobra la imagen una vez por cada campo de primer nivel del pedido (FIELDS en services/ai/fields.js). Nunca más de 2.
// La diferencia con el consumo informado se corrige después con settleQuota().
export const IMAGE_COPIES = 2;
export const neuronsFromTokens = (tokens) => Math.ceil(tokens * NEURONS_PER_TOKEN);

// Costo estimado antes de llamar al modelo: un token por bloque de 32×32 px y 2 marcadores por copia, más el esquema.
export function neuronsFor({ width, height }) {
  const imageTokens = Math.max(64, Math.ceil(width / 32) * Math.ceil(height / 32)) + 2;
  return neuronsFromTokens(imageTokens * IMAGE_COPIES + SCHEMA_TOKENS);
}
