// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio AUTH · serviceAccountToken(): token OAuth del Worker para escribir en Firestore.
// ════════════════════════════════════════════════════════════════════════════
// Access token de la cuenta de servicio con la que el Worker escribe en Firestore (colección aiQuota).
import { encoder, toBase64Url } from '../../utils/encoding.js';
import { RS256 } from './rs256.js';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';

let access = { token: null, email: null, expires: 0 };

// OAuth de la cuenta de servicio: un JWT firmado con su clave privada se cambia por un access token.
export async function serviceAccountToken(env, send, now) {
  const email = env.FIREBASE_CLIENT_EMAIL;
  if (access.email === email && access.expires > now) return access.token;
  // El secreto puede llegar con «\n» literales, como en el JSON de la cuenta de servicio.
  const pem = env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n').replace(/-----[^-]+-----|\s/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)), RS256, false, ['sign']);
  const iat = Math.floor(now / 1000);
  const encode = (value) => toBase64Url(encoder.encode(JSON.stringify(value)));
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({ iss: email, scope: 'https://www.googleapis.com/auth/datastore', aud: TOKEN_URL, iat, exp: iat + 3600 })}`;
  const assertion = `${unsigned}.${toBase64Url(await crypto.subtle.sign(RS256, key, encoder.encode(unsigned)))}`;
  const response = await send(TOKEN_URL, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) });
  if (!response.ok) throw new Error(`Google no aceptó la cuenta de servicio (${response.status}).`);
  const data = await response.json();
  access = { token: data.access_token, email, expires: now + (data.expires_in - 60) * 1000 };
  return access.token;
}
