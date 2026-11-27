import test from 'node:test';
import assert from 'node:assert/strict';
import { isVibrationSupported, parsePattern, vibrate, VIBRATION_PATTERNS, VIBRATIONS } from '../src/services/vibration.js';

test('sin la Vibration API no se llama a nada y no hay error', () => {
  for (const target of [{}, { vibrate: true }]) {
    assert.equal(isVibrationSupported(target), false);
    assert.equal(vibrate(VIBRATION_PATTERNS.saved, target), false);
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

test('las variaciones tienen identificador único y un ritmo propio', () => {
  assert.equal(new Set(VIBRATIONS.map(({ id }) => id)).size, VIBRATIONS.length);
  assert.equal(new Set(VIBRATIONS.map(({ pattern }) => pattern.join())).size, VIBRATIONS.length);
  for (const { id, label, use, pattern } of VIBRATIONS) {
    assert.ok(label && use, id);
    assert.deepEqual(parsePattern(pattern.join(', ')), { pattern }, id);
  }
});

test('el patrón propio acepta tiempos separados y rechaza los inválidos', () => {
  assert.deepEqual(parsePattern(' 100, 50 ;200 '), { pattern: [100, 50, 200] });
  assert.deepEqual(parsePattern('2000'), { pattern: [2000] });
  for (const text of ['', ' , ', 'abc', '-10', '1.5', '1e3', '2001', '0', '0, 100', Array(21).fill('10').join()]) {
    assert.ok(parsePattern(text).error, `«${text}»`);
  }
});
