// ════════════════════════════════════════════════════════════════════════════
// PUNTO DE ENTRADA del Worker (wrangler.jsonc → "main").
// workerd solo admite los handlers como exportación del módulo principal, así
// que acá no hay lógica: se reexporta el router.
//
// Recorrido de un pedido /api/*:
//   entry.js → routes/router.js → middlewares/ → controllers/ → services/
//   (utils/ y config/ los usa cualquier capa)
// ════════════════════════════════════════════════════════════════════════════
export { default } from './routes/router.js';
