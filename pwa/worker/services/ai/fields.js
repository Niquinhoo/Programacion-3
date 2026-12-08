// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio IA · FIELDS: esquema de campos que se le pide al modelo.
// ════════════════════════════════════════════════════════════════════════════
// Pedido al modelo de visión. Clairic es un modelo de extracción: no recibe un prompt sino campos tipados.
export const AI_MODEL = '@cf/cloudflare/clairic-flash';

// Cobra la imagen una vez por cada campo de primer nivel. Son 2, el máximo: el total va aparte para tener su
// propia confianza y el resto comparte un objeto. Si cambia la cantidad, actualizar IMAGE_COPIES en services/quota/cost.js.
export const FIELDS = {
  amount: { type: 'number', decimals: 2, minimum: 0, instructions: 'Total final pagado de un ticket argentino (coma decimal). No es el subtotal, el IVA, el efectivo entregado ni el vuelto' },
  ticket: { type: 'object', instructions: 'Datos del ticket de compra argentino', properties: {
    title: { type: 'text', maxLength: 40, instructions: 'Nombre del comercio impreso en el ticket' },
    category: { type: 'enum', enum: ['Alimentos', 'Transporte', 'Servicios', 'Otros'], instructions: 'Categoría del gasto' },
    // Todo texto necesita largo máximo: sin él, una fecha con año de dos cifras dejó al modelo sin responder.
    date: { type: 'text', maxLength: 10, instructions: 'Fecha de la compra como DD/MM/AAAA' },
  } },
};
