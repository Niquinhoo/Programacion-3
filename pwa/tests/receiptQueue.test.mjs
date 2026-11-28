import test from 'node:test';
import assert from 'node:assert/strict';
import { enqueueDelete, enqueueUpload, cancelUploads, memoryStorage, runQueue, MAX_ATTEMPTS, ORPHAN_GRACE_MS } from '../src/services/receiptQueue.js';

const URL_A = 'https://res.cloudinary.com/demo/image/upload/v1/expense-tracker/receipts/a.jpg';
const URL_B = 'https://res.cloudinary.com/demo/image/upload/v1/expense-tracker/receipts/b.jpg';
const blob = () => new Blob(['jpeg'], { type: 'image/jpeg' });
const failure = (code) => Object.assign(new Error(code), { code });

// Arma un entorno falso: gastos en memoria y registro de lo que se subió, borró y actualizó.
function setup(expenses = {}) {
  const log = { uploads: 0, deleted: [], updated: [] };
  const state = { ...expenses };
  return {
    log, state,
    deps: (overrides = {}) => ({
      getExpense: (id) => state[id],
      upload: async () => { log.uploads++; return URL_B; },
      deleteRemote: async (url) => { log.deleted.push(url); },
      setReceiptUrl: (id, url) => { log.updated.push([id, url]); state[id] = { ...state[id], receiptUrl: url }; },
      ...overrides,
    }),
  };
}

test('sube la foto pendiente y completa receiptUrl del gasto', async () => {
  const storage = memoryStorage();
  const { log, deps } = setup({ e1: { receiptUrl: null } });
  await enqueueUpload(storage, 'e1', blob());
  const result = await runQueue({ storage, ...deps() });
  assert.deepEqual(log.updated, [['e1', URL_B]]);
  assert.equal(log.uploads, 1);
  assert.deepEqual(await storage.list(), []);
  assert.equal(result.retryLater, false);
});

test('sin conexión no pierde la foto y avisa que hay que reintentar', async () => {
  const storage = memoryStorage();
  const { log, deps } = setup({ e1: { receiptUrl: null } });
  await enqueueUpload(storage, 'e1', blob());
  const result = await runQueue({ storage, ...deps({ upload: async () => { throw failure('offline'); } }) });
  assert.equal(result.retryLater, true);
  assert.equal((await storage.list()).length, 1);
  assert.deepEqual(log.updated, []);
});

test('un error de Cloudinary conserva la foto con el motivo', async () => {
  const storage = memoryStorage();
  const { deps } = setup({ e1: { receiptUrl: null } });
  await enqueueUpload(storage, 'e1', blob());
  await runQueue({ storage, ...deps({ upload: async () => { throw failure('http'); } }) });
  const [task] = await storage.list();
  assert.equal(task.attempts, 1);
  assert.equal(task.error, 'http');
});

test('al cambiar el comprobante, el anterior se encola para borrarse', async () => {
  const storage = memoryStorage();
  const { log, deps } = setup({ e1: { receiptUrl: URL_A } });
  await enqueueUpload(storage, 'e1', blob());
  const result = await runQueue({ storage, ...deps() });
  assert.deepEqual(log.updated, [['e1', URL_B]]);
  assert.deepEqual((await storage.list()).map(({ type, url }) => [type, url]), [['delete', URL_A]]);
  assert.equal(result.retryLater, true);
  await runQueue({ storage, ...deps() });
  assert.deepEqual(log.deleted, [URL_A]);
  assert.deepEqual(await storage.list(), []);
});

test('una foto nueva reemplaza a la que esperaba para el mismo gasto', async () => {
  const storage = memoryStorage();
  await enqueueUpload(storage, 'e1', blob());
  await enqueueUpload(storage, 'e1', blob());
  await enqueueUpload(storage, 'e2', blob());
  assert.equal((await storage.list()).length, 2);
  await cancelUploads(storage, 'e1');
  assert.deepEqual((await storage.list()).map((task) => task.expenseId), ['e2']);
});

test('si el gasto no aparece, espera un rato y después descarta la foto sin subirla', async () => {
  const storage = memoryStorage();
  const { log, deps } = setup({});
  await enqueueUpload(storage, 'nuevo', blob(), 1000);
  assert.equal((await runQueue({ storage, ...deps(), now: 1000 + 5000 })).retryLater, true);
  assert.equal((await storage.list()).length, 1);
  await runQueue({ storage, ...deps(), now: 1000 + ORPHAN_GRACE_MS + 1 });
  assert.deepEqual(await storage.list(), []);
  assert.equal(log.uploads, 0);
});

test('si el gasto se elimina mientras sube, la imagen subida se encola para borrarse', async () => {
  const storage = memoryStorage();
  const { state, deps } = setup({ e1: { receiptUrl: null } });
  await enqueueUpload(storage, 'e1', blob());
  await runQueue({ storage, ...deps({ upload: async () => { delete state.e1; return URL_B; } }) });
  assert.deepEqual((await storage.list()).map(({ type, url }) => [type, url]), [['delete', URL_B]]);
});

test('un borrado que Firestore todavía no confirmó se reintenta y, tras varios intentos, se abandona', async () => {
  const storage = memoryStorage();
  const { deps } = setup();
  await enqueueDelete(storage, URL_A);
  await enqueueDelete(storage, URL_A); // No se duplica.
  assert.equal((await storage.list()).length, 1);
  const busy = deps({ deleteRemote: async () => { throw failure('still-referenced'); } });
  for (let i = 1; i < MAX_ATTEMPTS; i++) {
    assert.equal((await runQueue({ storage, ...busy })).retryLater, true);
    assert.equal((await storage.list())[0].attempts, i);
  }
  await runQueue({ storage, ...busy });
  assert.deepEqual(await storage.list(), []);
});

test('sin el endpoint de borrado, las tareas quedan para más tarde y las subidas siguen', async () => {
  const storage = memoryStorage();
  const { log, deps } = setup({ e1: { receiptUrl: null } });
  await enqueueDelete(storage, URL_A);
  await enqueueUpload(storage, 'e1', blob());
  await runQueue({ storage, ...deps({ deleteRemote: async () => { throw failure('not-configured'); } }) });
  assert.deepEqual(log.updated, [['e1', URL_B]]);
  assert.deepEqual((await storage.list()).map(({ type, attempts }) => [type, attempts]), [['delete', 0]]);
});
