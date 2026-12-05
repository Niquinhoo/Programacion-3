// Router del Worker de STP4. Los archivos estáticos de la PWA los atiende Cloudflare antes de llegar acá
// (wrangler.jsonc: run_worker_first solo para /api/*). Cada ruta es una carpeta:
//
//   delete-receipt/  POST /api/receipts/delete  borra de Cloudinary un comprobante huérfano
//   read-receipt/    POST /api/receipts/read    lee un ticket con Workers AI
//   firebase/        identidad (ID token, cuenta de servicio) y contadores en Firestore
//   quota/           costo estimado y límites de la lectura con IA
//   shared/          respuesta JSON y conversiones de bytes
import { DELETE_ROUTE, handleDelete } from './delete-receipt/index.js';
import { READ_ROUTE, handleRead } from './read-receipt/index.js';
import { json } from './shared/http.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === DELETE_ROUTE) return handleDelete(request, env);
    if (pathname === READ_ROUTE) return handleRead(request, env);
    if (pathname.startsWith('/api/')) return json({ error: 'No encontrado.' }, 404);
    return env.ASSETS.fetch(request);
  },
};
