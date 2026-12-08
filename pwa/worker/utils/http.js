// ════════════════════════════════════════════════════════════════════════════
// UTILS — respuestas HTTP comunes a todas las capas.
// ════════════════════════════════════════════════════════════════════════════

// Respuesta JSON de las rutas /api/*. Sin caché: cada pedido tiene que llegar al Worker.
export const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

// 503 cuando falla un servicio de Google al controlar el acceso a la lectura con IA (token o cuota).
export function unavailable(error) {
  console.error('No se pudo controlar el acceso a la lectura con IA.', error);
  return json({ error: 'La lectura con IA no está disponible.', code: 'upstream' }, 503);
}
