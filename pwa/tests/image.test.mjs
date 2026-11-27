import test from 'node:test';
import assert from 'node:assert/strict';
import { fitWidth, isImageFile } from '../src/services/image.js';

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
