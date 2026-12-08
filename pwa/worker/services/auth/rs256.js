// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio AUTH · constante del algoritmo RS256.
// ════════════════════════════════════════════════════════════════════════════
// Algoritmo de firma de los JWT de Google (ID tokens y cuenta de servicio) para crypto.subtle.
export const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
