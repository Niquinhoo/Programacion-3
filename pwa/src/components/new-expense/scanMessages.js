// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Textos que ve la persona al terminar de leer un ticket. Funciones puras: se prueban sin navegador.

// result.status: ok | review | failed. quality: veredicto de checkQuality(). aiFailed: la IA no respondió.
export function scanResultMessage(status, quality = { ok: true }, aiFailed = false) {
  const message = {
    ok: 'Ticket leído. Revisá y guardá.',
    review: quality.ok ? 'Leímos el ticket con dudas: revisá los campos marcados.' : `Leímos el ticket, pero la foto no es buena (${quality.message.split(':')[0].toLowerCase()}): revisá los campos marcados.`,
    failed: 'No encontramos el total. Probá con otra foto o cargalo a mano: el comprobante igual queda adjunto.',
  }[status];
  // Que se sepa que lo que se ve es solo la lectura del teléfono.
  return (aiFailed ? 'La IA no respondió; esta es la lectura del teléfono. ' : '') + message;
}

export const scanErrorMessage = (offline) => (offline
  ? 'Sin conexión no se puede descargar el lector de tickets la primera vez. Cargá los datos a mano.'
  : 'No pudimos leer el ticket. Cargá los datos a mano o probá con otra foto.');

// Qué campos del formulario hay que mirar según por qué la lectura pidió revisión.
export function doubtfulFields(reasons) {
  const fields = new Set();
  if (reasons.includes('amount-guessed') || reasons.includes('no-total')) fields.add('amount');
  if (reasons.includes('no-title')) fields.add('name');
  if (reasons.includes('low-confidence') || reasons.includes('low-quality')) { fields.add('name'); fields.add('amount'); }
  return fields;
}
