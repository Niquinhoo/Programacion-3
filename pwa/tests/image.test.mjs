import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeCanvas, fitWidth, isImageFile } from '../src/services/image.js';

test('fitWidth no agranda las imágenes más chicas que el máximo', () => {
  assert.deepEqual(fitWidth(800, 600, 1200), { width: 800, height: 600 });
  assert.deepEqual(fitWidth(1200, 900, 1200), { width: 1200, height: 900 });
});

test('fitWidth reduce al máximo y mantiene la proporción', () => {
  assert.deepEqual(fitWidth(4032, 3024, 1200), { width: 1200, height: 900 });
  assert.deepEqual(fitWidth(3000, 4000, 1200), { width: 1200, height: 1600 });
  assert.deepEqual(fitWidth(1000, 333, 300), { width: 300, height: 100 });
});

test('isImageFile acepta solo archivos con tipo image/', () => {
  assert.equal(isImageFile({ type: 'image/jpeg' }), true);
  assert.equal(isImageFile({ type: 'image/png' }), true);
  assert.equal(isImageFile({ type: 'application/pdf' }), false);
  assert.equal(isImageFile({ type: '' }), false);
  assert.equal(isImageFile({}), false);
  assert.equal(isImageFile(null), false);
});

// Imita a toBlob(): si no soporta el tipo pedido, devuelve PNG.
const fakeCanvas = (supported) => ({ toBlob: (done, type) => done(new Blob(['x'], { type: supported.includes(type) ? type : 'image/png' })) });

test('encodeCanvas exporta WebP y cae a JPEG si el navegador no lo codifica', async () => {
  assert.equal((await encodeCanvas(fakeCanvas(['image/webp', 'image/jpeg']), 0.6)).type, 'image/webp');
  assert.equal((await encodeCanvas(fakeCanvas(['image/jpeg']), 0.6)).type, 'image/jpeg');
  await assert.rejects(encodeCanvas({ toBlob: (done) => done(null) }, 0.6), { code: 'encode' });
});

test('lleva las fotos de ticket a 720p sin agrandarlas', async () => {
  const { fitTicket } = await import('../src/services/image.js');
  assert.deepEqual(fitTicket(3000, 4000), { width: 720, height: 960 });
  assert.deepEqual(fitTicket(4000, 3000), { width: 960, height: 720 });
  assert.deepEqual(fitTicket(500, 900), { width: 500, height: 900 });
  assert.deepEqual(fitTicket(1000, 8000), { width: 320, height: 2560 });
});
