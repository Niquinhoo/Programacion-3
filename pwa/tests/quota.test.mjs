import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { READ_ROUTE } from '../worker/routes/router.js';
import { handleRead } from '../worker/controllers/readReceipt.controller.js';
import { FIELDS } from '../worker/services/ai/fields.js';
import { verifyIdToken } from '../worker/services/auth/verifyIdToken.js';
import { jpegSize } from '../worker/utils/jpegSize.js';
import { IMAGE_COPIES, MONTHLY_OVERAGE_NEURONS, neuronsFor } from '../worker/services/quota/cost.js';
import { settleQuota, takeQuota } from '../worker/services/quota/quota.js';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
const env = { FIREBASE_PROJECT_ID: 'proj', FIREBASE_CLIENT_EMAIL: 'w@proj.test', FIREBASE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }) };

function idToken(overrides = {}, key = privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encode({ alg: 'RS256', kid: 'k1' })}.${encode({ aud: 'proj', iss: 'https://securetoken.google.com/proj', sub: 'user1', iat: now, exp: now + 600, ...overrides })}`;
  return `${unsigned}.${createSign('RSA-SHA256').update(unsigned).sign(key, 'base64url')}`;
}

// Google y Firestore falsos: los contadores viven en un objeto en memoria.
function fakeGoogle(counters = {}, { firestoreStatus = 200 } = {}) {
  const send = async (url, init) => {
    if (String(url).includes('/jwk/')) return Response.json({ keys: [jwk] });
    if (String(url).includes('oauth2')) return Response.json({ access_token: 'at', expires_in: 3600 });
    const writeResults = JSON.parse(init.body).writes.map((write) => {
      const id = write.update.name.split('/aiQuota/')[1];
      counters[id] = (counters[id] ?? 0) + Number(write.updateTransforms[0].increment.integerValue);
      return { transformResults: [{ integerValue: String(counters[id]) }] };
    });
    return Response.json({ writeResults }, { status: firestoreStatus });
  };
  return { send, counters };
}

// Cabecera mínima de un JPEG: SOI y SOF0 con alto y ancho.
const jpeg = (width, height) => new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 0x11, 0]);

test('acepta solo ID tokens de Firebase firmados y vigentes', async () => {
  const { send } = fakeGoogle();
  assert.equal(await verifyIdToken(idToken(), 'proj', send), 'user1');
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  for (const bad of ['', 'a.b.c', idToken({ aud: 'otro' }), idToken({ exp: 1 }), idToken({ sub: 'a/b' }), idToken({}, other)]) {
    assert.equal(await verifyIdToken(bad, 'proj', send), null);
  }
});

test('lee el tamaño del JPEG y calcula el costo', () => {
  assert.deepEqual(jpegSize(jpeg(720, 1280)), { width: 720, height: 1280 });
  assert.equal(jpegSize(new Uint8Array([1, 2, 3])), null);
  assert.equal(neuronsFor({ width: 720, height: 1280 }), 22);
});

test('la imagen se cobra dos veces, el máximo, y la reserva lo sabe', () => {
  assert.equal(Object.keys(FIELDS).length, IMAGE_COPIES);
  assert.equal(IMAGE_COPIES, 2);
});

test('corta en 10 lecturas por minuto por usuario y por IP', async () => {
  const { send } = fakeGoogle();
  const now = Date.UTC(2026, 10, 28, 12);
  const take = (uid, ip, at = now) => takeQuota({ uid, ip, neurons: 13 }, env, send, at);
  for (let i = 0; i < 10; i++) assert.equal(await take('a', '1.1.1.1'), null);
  assert.equal(await take('a', '2.2.2.2'), 'rate-limited');
  assert.equal(await take('b', '1.1.1.1'), 'rate-limited');
  assert.equal(await take('a', '1.1.1.1', now + 60_000), null);
});

test('frena al superar US$0,50 de excedente en el mes y respeta las neuronas gratis del día', async () => {
  const now = Date.UTC(2026, 10, 28, 12);
  const { send, counters } = fakeGoogle({ 'day_2026-11-28': 10_000, 'month_2026-11': MONTHLY_OVERAGE_NEURONS - 13 });
  const take = (uid, at = now) => takeQuota({ uid, ip: uid, neurons: 13 }, env, send, at);
  assert.equal(MONTHLY_OVERAGE_NEURONS, 45454);
  assert.equal(await take('a'), null);
  assert.equal(await take('b'), 'budget-exhausted');
  assert.equal(await take('c', now + 86_400_000), null);
  assert.equal(counters['month_2026-11'], MONTHLY_OVERAGE_NEURONS + 13);
});

test('ajusta la cuota al consumo real, hacia arriba o hacia abajo', async () => {
  const now = Date.UTC(2026, 10, 28, 12);
  const { send, counters } = fakeGoogle({ 'day_2026-11-28': 10_010, 'month_2026-11': 10 });
  await settleQuota({ reserved: 39, tokens: 5500 }, env, send, now); // 51 neuronas
  assert.deepEqual([counters['day_2026-11-28'], counters['month_2026-11']], [10_022, 22]);
  await settleQuota({ reserved: 39, tokens: 1000 }, env, send, now); // 10 neuronas
  assert.deepEqual([counters['day_2026-11-28'], counters['month_2026-11']], [9_993, 0]);
});

const request = ({ body = jpeg(720, 1280), type = 'image/jpeg', token = idToken() } = {}) => new Request(`https://app.test${READ_ROUTE}`, {
  method: 'POST', headers: { 'content-type': type, ...(token && { authorization: `Bearer ${token}` }) }, body,
});
function withAi(answers, usage = {}) {
  const ai = { calls: 0, run: async () => { ai.calls++; return { answers, usage }; } };
  return { ...env, AI: ai };
}

test('lee el ticket con IA y devuelve cada campo con su confianza', async () => {
  const response = await handleRead(request(), withAi({ amount: { value: 1500.5, confidence: 0.98 }, ticket: { value: { title: 'Coto' }, confidence: 0.55 } }), fakeGoogle().send);
  assert.deepEqual(await response.json(), { data: {
    title: 'Coto', amount: 1500.5, date: null, category: null,
    confidence: { amount: 0.98, title: 0.55, category: 0.55, date: 0.55 },
  } });
});

test('no llama al modelo sin sesión, con fotos inválidas, sin cuota o si Firestore falla', async () => {
  const configured = withAi({});
  const status = async (options, send = fakeGoogle().send) => (await handleRead(request(options), configured, send)).status;
  assert.equal((await handleRead(request(), {})).status, 503);
  assert.equal(await status({ token: null }), 401);
  assert.equal(await status({ type: 'text/plain' }), 415);
  assert.equal(await status({ body: new Uint8Array() }), 400);
  assert.equal(await status({ body: new Uint8Array([1, 2, 3]) }), 400);
  assert.equal(await status({ body: jpeg(1080, 1920) }), 413);
  assert.equal(await status({ body: new Uint8Array(1024 * 1024 + 1) }), 413);
  const minute = Math.floor(Date.now() / 60_000);
  assert.equal(await status({}, fakeGoogle({ [`user_user1_${minute}`]: 10, [`user_user1_${minute + 1}`]: 10 }).send), 429);
  assert.equal(await status({}, fakeGoogle({}, { firestoreStatus: 500 }).send), 503);
  assert.equal(configured.AI.calls, 0);
});

const empty = { amount: {}, ticket: {} };

test('cuenta los tokens que cobró el modelo, aunque no se pueda ajustar la cuota', async () => {
  const day = `day_${new Date().toISOString().slice(0, 10)}`;
  const { send, counters } = fakeGoogle();
  await handleRead(request(), withAi(empty, { input_tokens: 4309 }), send);
  assert.equal(counters[day], 40);
  let commits = 0;
  const flaky = fakeGoogle();
  const failsOnSettle = async (url, init) => (String(url).includes(':commit') && ++commits > 2 ? new Response('', { status: 500 }) : flaky.send(url, init));
  assert.equal((await handleRead(request(), withAi(empty, { input_tokens: 4309 }), failsOnSettle)).status, 200);
  assert.equal(flaky.counters[day], 22);
});

test('todo campo de texto que se le pide al modelo tiene largo máximo', () => {
  const specs = Object.values(FIELDS).flatMap((field) => [field, ...Object.values(field.properties ?? {})]);
  for (const spec of specs.filter((s) => s.type === 'text')) assert.ok(spec.maxLength > 0, spec.instructions);
});

test('si el modelo no responde, el Worker corta y devuelve un error', async () => {
  const stuck = { ...env, AI: { run: () => new Promise(() => {}) } };
  assert.equal((await handleRead(request(), stuck, fakeGoogle().send, 20)).status, 502);
});

test('avisa si el modelo falla', async () => {
  assert.equal((await handleRead(request(), withAi(undefined), fakeGoogle().send)).status, 502);
});
