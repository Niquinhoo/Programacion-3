// ════════════════════════════════════════════════════════════════════════════
// CONFIG — constantes de configuración (sin lógica). Cambiar un límite = cambiar acá.
// ════════════════════════════════════════════════════════════════════════════
// Límites de la foto que acepta la ruta y del tiempo de espera del modelo.
export const MAX_IMAGE_BYTES = 1024 * 1024;
// La PWA manda la foto en 720p (fitTicket). Limitar los píxeles acota los tokens que puede costar cada lectura.
export const MAX_SHORT_SIDE = 720;
export const MAX_LONG_SIDE = 2560;
// Menor que los 15 s que espera la PWA: así el Worker llega a responder y a dejar registrado el fallo.
export const AI_TIMEOUT_MS = 10_000;
