import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import worker, { DELETE_ROUTE } from '../worker/routes/router.js';
import { handleDelete } from '../worker/controllers/deleteReceipt.controller.js';
import { publicIdFromUrl } from '../worker/services/cloudinary/publicId.js';
import { signParams } from '../worker/services/cloudinary/signature.js';

const CLOUD = 'demo';
const URL_OK = `https://res.cloudinary.com/${CLOUD}/image/upload/v1700000000/expense-tracker/receipts/abc_123.jpg`;
const env = { CLOUDINARY_CLOUD_NAME: CLOUD, CLOUDINARY_API_KEY: 'key', CLOUDINARY_API_SECRET: 'secret', FIREBASE_PROJECT_ID: 'proj' };
const post = (body) => new Request(`https://app.test${DELETE_ROUTE}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// fetch falso: responde a Firestore con o sin documento y a Cloudinary con result ok.
function fakeFetch({ referenced = false, firestoreStatus = 200 } = {}) {
  const calls = [];
  const send = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).startsWith('https://firestore.googleapis.com/')) {
      return Response.json(referenced ? [{ document: { name: 'x' }, readTime: 't' }] : [{ readTime: 't' }], { status: firestoreStatus });
    }
    return Response.json({ result: 'ok' });
  };
  return { send, calls };
}

test('obtiene el public_id solo de comprobantes de ese cloud y de la carpeta', () => {
  assert.equal(publicIdFromUrl(URL_OK, CLOUD), 'expense-tracker/receipts/abc_123');
  assert.equal(publicIdFromUrl(URL_OK.replace('v1700000000/', ''), CLOUD), 'expense-tracker/receipts/abc_123');
  for (const bad of [
    URL_OK.replace(`/${CLOUD}/`, '/otro/'),
    `https://res.cloudinary.com/${CLOUD}/image/upload/v1/otra-carpeta/abc.jpg`,
    `https://res.cloudinary.com/${CLOUD}/image/upload/w_200/expense-tracker/receipts/abc.jpg`,
    `https://res.cloudinary.com/${CLOUD}/image/upload/v1/expense-tracker/receipts/../x.jpg`,
    `https://res.cloudinary.com/${CLOUD}/image/upload/v1/expense-tracker/receipts/`,
    'https://evil.test/expense-tracker/receipts/abc.jpg',
    null,
  ]) assert.equal(publicIdFromUrl(bad, CLOUD), null, String(bad));
});

test('firma como pide Cloudinary: parámetros ordenados más el secreto, en SHA-1', async () => {
  const expected = createHash('sha1').update('invalidate=true&public_id=a/b&timestamp=10secret').digest('hex');
  assert.equal(await signParams({ timestamp: '10', public_id: 'a/b', invalidate: 'true' }, 'secret'), expected);
});

test('borra un comprobante que ningún gasto usa, con una petición firmada', async () => {
  const { send, calls } = fakeFetch();
  const response = await handleDelete(post({ url: URL_OK }), env, send);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { result: 'ok' });
  const query = JSON.parse(calls[0].init.body);
  assert.equal(query.structuredQuery.where.fieldFilter.value.stringValue, URL_OK);
  const destroy = calls[1];
  assert.equal(destroy.url, `https://api.cloudinary.com/v1_1/${CLOUD}/image/destroy`);
  const form = destroy.init.body;
  assert.equal(form.get('public_id'), 'expense-tracker/receipts/abc_123');
  assert.equal(form.get('api_key'), 'key');
  assert.equal(form.has('api_secret'), false);
  assert.match(form.get('signature'), /^[0-9a-f]{40}$/);
});

test('no borra un comprobante que un gasto todavía usa', async () => {
  const { send, calls } = fakeFetch({ referenced: true });
  const response = await handleDelete(post({ url: URL_OK }), env, send);
  assert.equal(response.status, 409);
  assert.equal(calls.length, 1);
});

test('rechaza URLs ajenas, métodos distintos de POST y la falta de secretos', async () => {
  const { send, calls } = fakeFetch();
  assert.equal((await handleDelete(post({ url: 'https://evil.test/a.jpg' }), env, send)).status, 400);
  assert.equal((await worker.fetch(new Request(`https://app.test${DELETE_ROUTE}`), env)).status, 405);
  assert.equal((await handleDelete(post({ url: URL_OK }), { ...env, CLOUDINARY_API_SECRET: '' }, send)).status, 503);
  assert.equal(calls.length, 0);
});

test('si Firestore falla, no borra y responde 502', async () => {
  const { send, calls } = fakeFetch({ firestoreStatus: 500 });
  const original = console.error;
  console.error = () => {};
  try {
    assert.equal((await handleDelete(post({ url: URL_OK }), env, send)).status, 502);
  } finally { console.error = original; }
  assert.equal(calls.length, 1);
});

test('las demás rutas van a los archivos estáticos', async () => {
  const assets = { fetch: async () => new Response('index') };
  assert.equal(await (await worker.fetch(new Request('https://app.test/expenses'), { ...env, ASSETS: assets })).text(), 'index');
  assert.equal((await worker.fetch(new Request('https://app.test/api/otra'), { ...env, ASSETS: assets })).status, 404);
});
