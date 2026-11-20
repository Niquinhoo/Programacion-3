// US 6: pruebas sin conexión de la PWA contra Firestore real.
// Uso (desde pwa/): node checks/us6-offline.mjs
// Requiere Playwright con Chromium y pwa/.env con la configuración de Firebase (para consultar Firestore por REST).
// Escribe gastos de prueba en la colección `expenses` y los borra al terminar.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require(process.env.PLAYWRIGHT_MODULE || resolve(process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }

const BASE = process.env.PWA_URL || 'https://expense-tracker-pwa-stp3.nicotrib699.workers.dev';
const SHOTS = resolve(import.meta.dirname, '../../docs/evidence/stp3');
mkdirSync(SHOTS, { recursive: true });

const env = Object.fromEntries(readFileSync(resolve(import.meta.dirname, '../.env'), 'utf8')
  .split('\n').filter((line) => line.includes('=') && !line.startsWith('#')).map((line) => line.trim().split('=')));
const docsUrl = `https://firestore.googleapis.com/v1/projects/${env.VITE_FIREBASE_PROJECT_ID}/databases/(default)/documents/expenses`;
const key = `key=${env.VITE_FIREBASE_API_KEY}`;
const listDocs = async () => (await (await fetch(`${docsUrl}?${key}`)).json()).documents ?? [];
const findDoc = async (title) => (await listDocs()).find((doc) => doc.fields.title?.stringValue === title);
async function waitForDoc(title, present = true, tries = 20) {
  for (let i = 0; i < tries; i++) {
    const doc = await findDoc(title);
    if (Boolean(doc) === present) return doc;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Firestore: "${title}" ${present ? 'no llegó' : 'sigue presente'}.`);
}

const run = Date.now().toString().slice(-5);
const titles = { t1: `US6 prueba 1 sin conexión ${run}`, t3: `US6 prueba 3 cerrar ${run}` };
const profile = mkdtempSync(join(tmpdir(), 'us6-pwa-'));
const options = { headless: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
const results = [];

async function openExpenses(page) {
  await page.goto(`${BASE}/expenses`);
  await page.locator('.listing-page').waitFor();
  await page.locator('.listing-page [role=status]').waitFor({ state: 'detached', timeout: 30000 });
}
async function addExpense(page, title, amount) {
  await page.getByRole('button', { name: 'Nuevo gasto', exact: true }).click();
  await page.getByPlaceholder('Ej.: Supermercado').fill(title);
  await page.getByPlaceholder('Ej.: 25000,50').fill(amount);
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
}
const card = (page, title) => page.locator('.listing-page .expense-card', { hasText: title });

let context;
try {
  // Primera carga con conexión: instala el Service Worker y llena la caché de Firestore (IndexedDB).
  context = await playwright.chromium.launchPersistentContext(profile, options);
  let page = context.pages()[0] ?? await context.newPage();
  await openExpenses(page);
  await page.evaluate(() => navigator.serviceWorker.ready);

  // Prueba 1: sin conexión, crear un gasto.
  await context.setOffline(true);
  await addExpense(page, titles.t1, '1500');
  await card(page, titles.t1).waitFor();
  assert.equal(await findDoc(titles.t1), undefined, 'Sin conexión el gasto todavía no está en el servidor.');
  await page.screenshot({ path: join(SHOTS, 'pwa-us6-1-alta-sin-conexion.png') });
  results.push('1. Sin conexión, el gasto aparece al instante en el listado (caché local); todavía no está en Firestore.');

  // Prueba 2: volver a conectar. Llega a Firestore y a otra instancia abierta.
  const browser2 = await playwright.chromium.launch({ headless: true });
  const other = await (await browser2.newContext({ viewport: options.viewport, deviceScaleFactor: 2 })).newPage();
  await openExpenses(other);
  await context.setOffline(false);
  const synced = await waitForDoc(titles.t1);
  await card(other, titles.t1).waitFor({ timeout: 30000 });
  assert.ok(synced.fields.createdAt.timestampValue, 'createdAt quedó con la hora del servidor.');
  await page.screenshot({ path: join(SHOTS, 'pwa-us6-2-reconectada.png') });
  await other.screenshot({ path: join(SHOTS, 'pwa-us6-2-otra-instancia.png') });
  await browser2.close();
  results.push(`2. Al reconectar, el gasto llegó a Firestore (createdAt ${synced.fields.createdAt.timestampValue}) y apareció sin recargar en otra instancia.`);

  // Prueba 3: sin conexión, crear un gasto, cerrar la app y reabrir con conexión.
  await context.setOffline(true);
  await addExpense(page, titles.t3, '2750');
  await card(page, titles.t3).waitFor();
  await page.screenshot({ path: join(SHOTS, 'pwa-us6-3-antes-de-cerrar.png') });
  await context.close();
  assert.equal(await findDoc(titles.t3), undefined, 'Con la app cerrada, el gasto no llegó al servidor.');
  context = await playwright.chromium.launchPersistentContext(profile, options);
  page = context.pages()[0] ?? await context.newPage();
  await openExpenses(page);
  await card(page, titles.t3).waitFor();
  await waitForDoc(titles.t3);
  await page.screenshot({ path: join(SHOTS, 'pwa-us6-3-reabierta.png') });
  results.push('3. El gasto creado sin conexión sobrevivió al cierre (IndexedDB) y se sincronizó al reabrir con conexión.');

  // Prueba 4: sin conexión, abrir la app desde cero.
  await context.close();
  context = await playwright.chromium.launchPersistentContext(profile, { ...options, offline: true });
  page = context.pages()[0] ?? await context.newPage();
  await openExpenses(page);
  await card(page, titles.t1).waitFor();
  await card(page, titles.t3).waitFor();
  await page.screenshot({ path: join(SHOTS, 'pwa-us6-4-apertura-sin-conexion.png') });
  results.push('4. Sin conexión desde el inicio, el Service Worker sirve la app y Firestore muestra los gastos desde IndexedDB.');

  console.log(results.join('\n'));
  console.log(`Capturas en ${SHOTS}`);
} finally {
  await context?.close().catch(() => {});
  // Limpieza: borra los gastos de prueba de Firestore.
  for (const doc of await listDocs()) {
    if (Object.values(titles).includes(doc.fields.title?.stringValue)) await fetch(`https://firestore.googleapis.com/v1/${doc.name}?${key}`, { method: 'DELETE' });
  }
  rmSync(profile, { recursive: true, force: true });
}
