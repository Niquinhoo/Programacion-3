import test from 'node:test';
import assert from 'node:assert/strict';
import { applyWhenIdle } from '../src/services/appUpdate.js';

test('la versión nueva espera a que se cierre el formulario', async () => {
  let open = true;
  let applied = 0;
  applyWhenIdle(() => applied++, { busy: () => open, wait: 5 });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(applied, 0);
  open = false;
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(applied, 1);
});
