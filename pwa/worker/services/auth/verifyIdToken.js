// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio AUTH · verifyIdToken(): valida el JWT de Firebase (lo usa middlewares/requireUser.js).
// ════════════════════════════════════════════════════════════════════════════
// Comprueba el ID token de la persona (Authentication anónima) con las claves públicas de Google,
// sin el SDK de Admin (no corre en workerd).
import { decodeJsonPart, encoder, fromBase64Url } from '../../utils/encoding.js';
import { RS256 } from './rs256.js';

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let jwks = { keys: [], expires: 0 };

// Devuelve el uid, o null si el token no es válido. Lanza solo si no se pueden pedir las claves de Google.
export async function verifyIdToken(token, projectId, send = fetch, now = Date.now()) {
  let header;
  let payload;
  let signature;
  const parts = String(token).split('.');
  try {
    if (parts.length !== 3) return null;
    header = decodeJsonPart(parts[0]);
    payload = decodeJsonPart(parts[1]);
    signature = fromBase64Url(parts[2]);
  } catch {
    return null;
  }
  const seconds = now / 1000;
  const valid = header?.alg === 'RS256'
    && payload?.aud === projectId
    && payload.iss === `https://securetoken.google.com/${projectId}`
    && payload.exp > seconds
    && payload.iat <= seconds + 60
    && typeof payload.sub === 'string' && /^[\w-]{1,128}$/.test(payload.sub);
  if (!valid) return null;

  if (jwks.expires <= now) {
    const response = await send(JWKS_URL);
    if (!response.ok) throw new Error(`No se pudieron leer las claves de Firebase (${response.status}).`);
    jwks = { keys: (await response.json()).keys, expires: now + 3_600_000 };
  }
  const jwk = jwks.keys.find((key) => key.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, RS256, false, ['verify']);
  const ok = await crypto.subtle.verify(RS256, key, signature, encoder.encode(`${parts[0]}.${parts[1]}`));
  return ok ? payload.sub : null;
}
