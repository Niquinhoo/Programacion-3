// Quién pide una lectura con IA y cuánto puede gastar. Todo el estado vive en Firebase:
// Authentication (anónima) identifica al usuario y Firestore guarda los contadores en `aiQuota`.
// Las reglas de Firestore niegan esa colección a los clientes: solo escribe el Worker, con una cuenta de servicio.

export const RATE_LIMIT_PER_MINUTE = 10;
export const FREE_NEURONS_PER_DAY = 10_000;
export const NEURONS_PER_TOKEN = 9091 / 1_000_000; // clairic-flash: 9.091 neuronas por millón de tokens.
// US$0,50 de excedente por mes, a US$0,011 cada 1.000 neuronas.
export const MONTHLY_OVERAGE_NEURONS = Math.floor((0.5 / 0.011) * 1000);
// Margen para el esquema de campos, que también se cobra como tokens de entrada.
const SCHEMA_TOKENS = 500;
// El modelo cobra la imagen una vez por cada campo de primer nivel del pedido (FIELDS en receipts.js). Nunca más de 2.
// La diferencia con el consumo informado se corrige después con settleQuota().
export const IMAGE_COPIES = 2;
export const neuronsFromTokens = (tokens) => Math.ceil(tokens * NEURONS_PER_TOKEN);

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

const encoder = new TextEncoder();
const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const fromBase64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const toBase64Url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decodePart = (part) => JSON.parse(new TextDecoder().decode(fromBase64Url(part)));

let jwks = { keys: [], expires: 0 };

// Verifica un ID token de Firebase y devuelve el uid, o null si no es válido.
// Lanza solo si no se pueden pedir las claves de Google.
export async function verifyIdToken(token, projectId, send = fetch, now = Date.now()) {
  let header;
  let payload;
  let signature;
  const parts = String(token).split('.');
  try {
    if (parts.length !== 3) return null;
    header = decodePart(parts[0]);
    payload = decodePart(parts[1]);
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

let access = { token: null, email: null, expires: 0 };

// OAuth de la cuenta de servicio: un JWT firmado con su clave privada se cambia por un access token.
async function accessToken(env, send, now) {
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

// Suma a varios contadores en un solo commit atómico y devuelve los totales ya actualizados.
async function increment(counters, env, send, now) {
  const database = `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)`;
  const response = await send(`https://firestore.googleapis.com/v1/${database}/documents:commit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await accessToken(env, send, now)}` },
    body: JSON.stringify({ writes: counters.map(({ id, by, ttl }) => ({
      // expiresAt permite borrar los contadores viejos con una política TTL de Firestore.
      update: { name: `${database}/documents/aiQuota/${id}`, fields: { expiresAt: { timestampValue: new Date(now + ttl).toISOString() } } },
      updateMask: { fieldPaths: ['expiresAt'] },
      updateTransforms: [{ fieldPath: 'count', increment: { integerValue: String(by) } }],
    })) }),
  });
  if (!response.ok) throw new Error(`Firestore respondió ${response.status} al contar la cuota.`);
  return (await response.json()).writeResults.map((result) => Number(result.transformResults[0].integerValue));
}

// Ancho y alto leídos de la cabecera del JPEG, o null si no es un JPEG legible.
export function jpegSize(bytes) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let i = 2; i + 8 < bytes.length;) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    if (marker === 0xff) { i++; continue; }
    // SOF0 a SOF15, sin DHT (C4), JPG (C8) ni DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      const height = (bytes[i + 5] << 8) | bytes[i + 6];
      const width = (bytes[i + 7] << 8) | bytes[i + 8];
      return width && height ? { width, height } : null;
    }
    i += 2 + ((bytes[i + 2] << 8) | bytes[i + 3]);
  }
  return null;
}

// Costo estimado antes de llamar al modelo: un token por bloque de 32×32 px y 2 marcadores por copia, más el esquema.
export function neuronsFor({ width, height }) {
  const imageTokens = Math.max(64, Math.ceil(width / 32) * Math.ceil(height / 32)) + 2;
  return neuronsFromTokens(imageTokens * IMAGE_COPIES + SCHEMA_TOKENS);
}

const MINUTE = 60_000;
const DAY = 86_400_000;
const utcDate = (now) => new Date(now).toISOString().slice(0, 10); // UTC, igual que el reinicio de Workers AI.

// Suma neuronas (o las devuelve, si es negativo) al día y pasa al mes la parte que excede las gratis.
// Devuelve ese excedente y el total del mes (null si no cambió).
async function charge(neurons, env, send, now) {
  const date = utcDate(now);
  const [today] = await increment([{ id: `day_${date}`, by: neurons, ttl: 40 * DAY }], env, send, now);
  const extra = Math.max(0, today - FREE_NEURONS_PER_DAY) - Math.max(0, today - neurons - FREE_NEURONS_PER_DAY);
  if (!extra) return { extra, month: null };
  const [month] = await increment([{ id: `month_${date.slice(0, 7)}`, by: extra, ttl: 400 * DAY }], env, send, now);
  return { extra, month };
}

// Reemplaza lo reservado por lo que el modelo cobró de verdad. `now` es el de la reserva, para caer en el mismo día.
export async function settleQuota({ reserved, tokens }, env, send = fetch, now = Date.now()) {
  const difference = neuronsFromTokens(tokens) - reserved;
  if (difference) await charge(difference, env, send, now);
}

// Reserva una lectura. Devuelve null si se puede llamar al modelo, o 'rate-limited' / 'budget-exhausted'.
export async function takeQuota({ uid, ip, neurons }, env, send = fetch, now = Date.now()) {
  const minute = Math.floor(now / MINUTE);
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(ip));
  // La IP no se guarda en claro.
  const ipHash = toBase64Url(digest).slice(0, 22);
  // shortcut: ventana fija por minuto (en el cambio de minuto pueden pasar hasta 20 seguidas);
  // pasar a ventana deslizante si se abusa de ese borde.
  const perMinute = await increment([
    { id: `user_${uid}_${minute}`, by: 1, ttl: DAY },
    { id: `ip_${ipHash}_${minute}`, by: 1, ttl: DAY },
  ], env, send, now);
  if (perMinute.some((count) => count > RATE_LIMIT_PER_MINUTE)) return 'rate-limited';

  const { extra, month } = await charge(neurons, env, send, now);
  return extra && month > MONTHLY_OVERAGE_NEURONS ? 'budget-exhausted' : null;
}
