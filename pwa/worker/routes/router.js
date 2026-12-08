// ════════════════════════════════════════════════════════════════════════════
// CAPA ROUTER — decide QUÉ controlador atiende cada pedido. No valida datos ni
// habla con servicios externos: solo mira método + ruta.
//
// Los archivos estáticos de la PWA los sirve Cloudflare antes de llegar acá
// (wrangler.jsonc: run_worker_first solo para /api/*).
//
//   Método  Ruta                    Controlador
//   POST    /api/receipts/delete    controllers/deleteReceipt.controller.js
//   POST    /api/receipts/read      controllers/readReceipt.controller.js
// ════════════════════════════════════════════════════════════════════════════
import { handleDelete } from '../controllers/deleteReceipt.controller.js';
import { handleRead } from '../controllers/readReceipt.controller.js';
import { json } from '../utils/http.js';

export const DELETE_ROUTE = '/api/receipts/delete';
export const READ_ROUTE = '/api/receipts/read';

// Tabla de rutas: ruta → { método aceptado, controlador }.
const ROUTES = {
  [DELETE_ROUTE]: { method: 'POST', controller: handleDelete },
  [READ_ROUTE]: { method: 'POST', controller: handleRead },
};

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const route = ROUTES[pathname];

    // Ruta conocida: chequea el método y delega en el controlador.
    if (route) {
      if (request.method !== route.method) return json({ error: `Usá ${route.method}.` }, 405);
      return route.controller(request, env);
    }

    // /api/* desconocida → 404 JSON. Cualquier otra cosa → archivos de la PWA.
    if (pathname.startsWith('/api/')) return json({ error: 'No encontrado.' }, 404);
    return env.ASSETS.fetch(request);
  },
};
