import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteReceipt, getReceiptThumbnail, isCloudinaryConfigured, readCloudinaryConfig, uploadReceipt } from '../src/services/cloudinary.js';

const env = { VITE_CLOUDINARY_CLOUD_NAME: 'demo-cloud', VITE_CLOUDINARY_UPLOAD_PRESET: 'expense-tracker' };
const SECURE_URL = 'https://res.cloudinary.com/demo-cloud/image/upload/v1700000000/receipt.jpg';
const receipt = () => new Blob(['jpeg'], { type: 'image/jpeg' });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

// Simula fetch y guarda cada llamada para comprobar la URL y el FormData enviados.
function fakeFetch(response) {
  const calls = [];
  const send = async (url, init) => {
    calls.push({ url, init });
    return response;
  };
  return { send, calls };
}

test('lee el Cloud Name y el preset de las variables, sin espacios', () => {
  assert.deepEqual(readCloudinaryConfig({ VITE_CLOUDINARY_CLOUD_NAME: ' demo-cloud ', VITE_CLOUDINARY_UPLOAD_PRESET: 'expense-tracker' }), { cloudName: 'demo-cloud', uploadPreset: 'expense-tracker' });
  assert.deepEqual(readCloudinaryConfig({}), { cloudName: '', uploadPreset: '' });
  assert.equal(typeof isCloudinaryConfigured, 'boolean');
});

test('sin Cloud Name o sin preset se rechaza sin llamar a la red', async () => {
  for (const incomplete of [{}, { VITE_CLOUDINARY_CLOUD_NAME: 'demo-cloud' }, { VITE_CLOUDINARY_CLOUD_NAME: ' ', VITE_CLOUDINARY_UPLOAD_PRESET: 'expense-tracker' }]) {
    const { send, calls } = fakeFetch(json({ secure_url: SECURE_URL }));
    await assert.rejects(uploadReceipt(receipt(), { env: incomplete, fetch: send, online: true }), { code: 'not-configured' });
    assert.equal(calls.length, 0);
  }
});

test('sube un FormData con el archivo y el preset, y devuelve secure_url', async () => {
  const { send, calls } = fakeFetch(json({ secure_url: SECURE_URL }));
  assert.equal(await uploadReceipt(receipt(), { env, fetch: send, online: true }), SECURE_URL);
  assert.equal(calls.length, 1);
  const { url, init } = calls[0];
  assert.equal(url, 'https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
  assert.equal(init.method, 'POST');
  assert.ok(init.body instanceof FormData);
  assert.equal(init.body.get('upload_preset'), 'expense-tracker');
  assert.equal(init.body.get('file').name, 'receipt.jpg');
  assert.equal(init.body.get('file').type, 'image/jpeg');
});

test('si Cloudinary responde con error, lanza un Error con su mensaje y el estado', async () => {
  const { send } = fakeFetch(json({ error: { message: 'Upload preset not found' } }, 400));
  await assert.rejects(uploadReceipt(receipt(), { env, fetch: send, online: true }), (error) => {
    assert.equal(error.code, 'http');
    assert.equal(error.status, 400);
    assert.match(error.message, /Upload preset not found/);
    return true;
  });
});

test('una respuesta sin secure_url no se da por subida', async () => {
  const { send } = fakeFetch(json({}));
  await assert.rejects(uploadReceipt(receipt(), { env, fetch: send, online: true }), { code: 'invalid-response' });
});

test('sin conexión no intenta la subida y falla con code offline', async () => {
  const { send, calls } = fakeFetch(json({ secure_url: SECURE_URL }));
  await assert.rejects(uploadReceipt(receipt(), { env, fetch: send, online: false }), { code: 'offline' });
  assert.equal(calls.length, 0);
});

test('un corte de red durante el envío se informa con code network', async () => {
  const send = async () => {
    throw new TypeError('Failed to fetch');
  };
  await assert.rejects(uploadReceipt(receipt(), { env, fetch: send, online: true }), { code: 'network' });
});

test('una subida que supera el plazo se corta con code timeout', async () => {
  const send = (url, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  await assert.rejects(uploadReceipt(receipt(), { env, fetch: send, online: true, timeoutMs: 10 }), { code: 'timeout' });
});

test('cancelar desde la pantalla corta la subida con code aborted', async () => {
  const controller = new AbortController();
  const send = (url, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  const pending = uploadReceipt(receipt(), { env, fetch: send, online: true, signal: controller.signal, timeoutMs: 1000 });
  controller.abort();
  await assert.rejects(pending, { code: 'aborted' });
});

test('getReceiptThumbnail agrega la transformación justo después de /upload/', () => {
  assert.equal(getReceiptThumbnail(SECURE_URL, 200), 'https://res.cloudinary.com/demo-cloud/image/upload/c_limit,w_200,q_auto,f_webp/v1700000000/receipt.jpg');
  assert.equal(getReceiptThumbnail(SECURE_URL, 800), 'https://res.cloudinary.com/demo-cloud/image/upload/c_limit,w_800,q_auto,f_webp/v1700000000/receipt.jpg');
  assert.equal(getReceiptThumbnail(SECURE_URL, 144, 144), 'https://res.cloudinary.com/demo-cloud/image/upload/c_fill,w_144,h_144,q_auto,f_webp/v1700000000/receipt.jpg');
});

test('getReceiptThumbnail deja intactas las URLs que no son de Cloudinary y convierte null en null', () => {
  const other = 'https://example.com/upload/receipt.jpg';
  assert.equal(getReceiptThumbnail(other, 200), other);
  assert.equal(getReceiptThumbnail('data:image/jpeg;base64,AAAA', 200), 'data:image/jpeg;base64,AAAA');
  assert.equal(getReceiptThumbnail(null, 200), null);
  assert.equal(getReceiptThumbnail(undefined, 200), null);
  assert.equal(getReceiptThumbnail(SECURE_URL, 0), SECURE_URL);
});

test('deleteReceipt pide el borrado al Worker y traduce sus respuestas', async () => {
  const { send, calls } = fakeFetch(json({ result: 'ok' }));
  assert.equal(await deleteReceipt(SECURE_URL, { fetch: send, online: true }), 'ok');
  assert.equal(calls[0].url, '/api/receipts/delete');
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].init.body), { url: SECURE_URL });

  await assert.rejects(deleteReceipt(SECURE_URL, { fetch: send, online: false }), { code: 'offline' });
  await assert.rejects(deleteReceipt(SECURE_URL, { fetch: fakeFetch(json({}, 409)).send, online: true }), { code: 'still-referenced' });
  await assert.rejects(deleteReceipt(SECURE_URL, { fetch: fakeFetch(json({}, 503)).send, online: true }), { code: 'not-configured' });
  await assert.rejects(deleteReceipt(SECURE_URL, { fetch: fakeFetch(new Response('<html>', { status: 404 })).send, online: true }), { code: 'not-configured' });
  await assert.rejects(deleteReceipt(SECURE_URL, { fetch: fakeFetch(json({ error: 'x' }, 502)).send, online: true }), { code: 'http' });
  await assert.rejects(deleteReceipt(SECURE_URL, { fetch: async () => { throw new TypeError('fail'); }, online: true }), { code: 'network' });
});
