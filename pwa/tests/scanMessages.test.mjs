import test from 'node:test';
import assert from 'node:assert/strict';
import { doubtfulFields, scanErrorMessage, scanResultMessage } from '../src/components/new-expense/scanMessages.js';

test('el mensaje de revisión nombra el problema de la foto y avisa si la IA no respondió', () => {
  assert.equal(scanResultMessage('ok'), 'Ticket leído. Revisá y guardá.');
  assert.match(scanResultMessage('review', { ok: false, message: 'Muy oscuro: buscá más luz' }), /\(muy oscuro\)/);
  assert.match(scanResultMessage('failed', { ok: true }, true), /^La IA no respondió; .*No encontramos el total/);
  assert.match(scanErrorMessage(true), /Sin conexión/);
});

test('cada motivo de revisión marca los campos que hay que mirar', () => {
  assert.deepEqual([...doubtfulFields(['amount-guessed'])], ['amount']);
  assert.deepEqual([...doubtfulFields(['no-title'])], ['name']);
  assert.deepEqual([...doubtfulFields(['low-quality'])].sort(), ['amount', 'name']);
  assert.equal(doubtfulFields([]).size, 0);
});
