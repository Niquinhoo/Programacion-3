// Respuesta JSON de las rutas /api/*. Sin caché: cada pedido tiene que llegar al Worker.
export const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
