import test from 'node:test';
import assert from 'node:assert/strict';
import { isVibrationSupported, vibrate, VIBRATION_PATTERNS } from '../src/services/vibration.js';

test('sin la Vibration API no se llama a nada y no hay error', () => {
  for (const target of [undefined, null, {}, { vibrate: true }]) {
    assert.equal(isVibrationSupported(target ?? {}), false);
    assert.equal(vibrate(VIBRATION_PATTERNS.saved, target ?? {}), false);
  }
});

test('el servicio entrega el patrón al navegador y conserva su respuesta', () => {
  const calls = [];
  // Como en el navegador real, el método exige ejecutarse sobre su objeto.
  const target = { accepted: true, vibrate(pattern) { calls.push(pattern); return this.accepted; } };
  assert.equal(vibrate(VIBRATION_PATTERNS.saved, target), true);
  target.accepted = false;
  assert.equal(vibrate(VIBRATION_PATTERNS.removed, target), false);
  assert.deepEqual(calls, [VIBRATION_PATTERNS.saved, VIBRATION_PATTERNS.removed]);
});

test('un error del navegador no rompe la app', (t) => {
  t.mock.method(console, 'warn', () => {});
  const target = { vibrate() { throw new Error('bloqueado'); } };
  assert.equal(vibrate(VIBRATION_PATTERNS.saved, target), false);
});

test('guardar y eliminar se distinguen', () => {
  assert.equal(VIBRATION_PATTERNS.saved.length, 1);
  assert.equal(VIBRATION_PATTERNS.removed.length, 3);
});
