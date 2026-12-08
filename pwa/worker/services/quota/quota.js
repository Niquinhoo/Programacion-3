// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio CUOTA · takeQuota() / settleQuota(): límites por minuto y tope de gasto.
// ════════════════════════════════════════════════════════════════════════════
// Límites de la lectura con IA (cuota).
//
//   quota.js   ← takeQuota (antes de llamar al modelo) y settleQuota (después, con el consumo real)
//   └── cost.js  constantes de precio y neuronsFor(): costo estimado según el tamaño de la foto
//
// Todo el estado vive en Firebase: los contadores están en la colección `aiQuota` (services/firestore/counters.js)
// y las reglas de Firestore la niegan a los clientes.
import { incrementCounters } from '../firestore/counters.js';
import { encoder, toBase64Url } from '../../utils/encoding.js';
import { FREE_NEURONS_PER_DAY, MONTHLY_OVERAGE_NEURONS, neuronsFromTokens, RATE_LIMIT_PER_MINUTE } from './cost.js';

const MINUTE = 60_000;
const DAY = 86_400_000;
const utcDate = (now) => new Date(now).toISOString().slice(0, 10); // UTC, igual que el reinicio de Workers AI.

// Suma neuronas (o las devuelve, si es negativo) al día y pasa al mes la parte que excede las gratis.
// Devuelve ese excedente y el total del mes (null si no cambió).
async function charge(neurons, env, send, now) {
  const date = utcDate(now);
  const [today] = await incrementCounters([{ id: `day_${date}`, by: neurons, ttl: 40 * DAY }], env, send, now);
  const extra = Math.max(0, today - FREE_NEURONS_PER_DAY) - Math.max(0, today - neurons - FREE_NEURONS_PER_DAY);
  if (!extra) return { extra, month: null };
  const [month] = await incrementCounters([{ id: `month_${date.slice(0, 7)}`, by: extra, ttl: 400 * DAY }], env, send, now);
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
  const perMinute = await incrementCounters([
    { id: `user_${uid}_${minute}`, by: 1, ttl: DAY },
    { id: `ip_${ipHash}_${minute}`, by: 1, ttl: DAY },
  ], env, send, now);
  if (perMinute.some((count) => count > RATE_LIMIT_PER_MINUTE)) return 'rate-limited';

  const { extra, month } = await charge(neurons, env, send, now);
  return extra && month > MONTHLY_OVERAGE_NEURONS ? 'budget-exhausted' : null;
}
