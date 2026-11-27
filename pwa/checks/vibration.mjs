// US 5 del Sprint 4: comprueba cuándo la app pide vibrar.
// Reemplaza navigator.vibrate para registrar las llamadas: no demuestra que un equipo vibre.
// Correr sin .env (modo localStorage) para no escribir en Firestore.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require(process.env.PLAYWRIGHT_MODULE || resolve(process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }
const url = process.env.PWA_URL || 'http://127.0.0.1:5173';
const browser = await playwright.chromium.launch({ headless: true, channel: process.env.PWA_BROWSER_CHANNEL });

async function open(initScript) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await context.addInitScript(initScript);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);
  return { context, page, errors };
}

async function addExpense(page, name) {
  await page.getByRole('button', { name: 'Cargar un gasto', exact: true }).click();
  await page.getByPlaceholder('Ej.: Supermercado').fill(name);
  await page.getByPlaceholder('Ej.: 25000,50').fill('10');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByTestId('expense-sheet').waitFor({ state: 'detached' });
}

async function openDetail(page, name) {
  await page.getByRole('link', { name: 'Gastos', exact: true }).click();
  await page.locator('.listing-page').getByRole('link', { name: new RegExp(`Ver detalle de ${name}`) }).click();
  await page.getByRole('heading', { name, exact: true }).waitFor();
}

async function remove(page, accept) {
  page.once('dialog', (dialog) => (accept ? dialog.accept() : dialog.dismiss()));
  await page.getByRole('button', { name: 'Eliminar gasto', exact: true }).click();
}

const goTo = (page, tab) => page.getByRole('link', { name: tab, exact: true }).click();
const vibrationSwitch = (page) => page.getByRole('switch', { name: 'Vibración', exact: true });

try {
  // Navegador con la API: las llamadas quedan en window.__vibrations.
  const supported = await open(() => {
    window.__vibrations = [];
    Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: (pattern) => { window.__vibrations.push(pattern); return true; } });
  });
  const { page } = supported;
  const calls = () => page.evaluate(() => window.__vibrations.splice(0));

  assert.deepEqual(await calls(), [], 'No vibrar al abrir la app.');
  await page.getByRole('button', { name: 'Cargar un gasto', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByRole('alert').waitFor();
  assert.deepEqual(await calls(), [], 'No vibrar si el formulario es inválido.');
  await page.getByPlaceholder('Ej.: Supermercado').fill('Con vibración');
  await page.getByPlaceholder('Ej.: 25000,50').fill('10');
  await page.locator('form').evaluate((form) => { form.requestSubmit(); form.requestSubmit(); });
  await page.getByTestId('expense-sheet').waitFor({ state: 'detached' });
  assert.deepEqual(await calls(), [[100]], 'Un pulso al guardar, aunque se envíe dos veces.');

  await openDetail(page, 'Con vibración');
  await remove(page, false);
  assert.deepEqual(await calls(), [], 'No vibrar si se cancela la eliminación.');
  await remove(page, true);
  await page.waitForURL('**/expenses');
  assert.deepEqual(await calls(), [[80, 80, 80]], 'Dos pulsos al eliminar.');

  await goTo(page, 'Ajustes');
  assert.equal(await vibrationSwitch(page).isChecked(), true, 'Activada por defecto.');
  await vibrationSwitch(page).click();
  assert.deepEqual(await calls(), [], 'Apagarla no vibra.');
  await page.reload();
  assert.equal(await vibrationSwitch(page).isChecked(), false, 'La preferencia se conserva al recargar.');
  await goTo(page, 'Inicio');
  await addExpense(page, 'Sin vibración');
  await openDetail(page, 'Sin vibración');
  await remove(page, true);
  await page.waitForURL('**/expenses');
  assert.deepEqual(await calls(), [], 'Apagada, no vibra al guardar ni al eliminar.');
  await goTo(page, 'Ajustes');
  await vibrationSwitch(page).click();
  assert.deepEqual(await calls(), [[100]], 'Al activarla vibra una vez como prueba.');
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, 'ajustes-con-vibracion.png') });
  assert.deepEqual(supported.errors, []);
  await supported.context.close();
  console.log('OK: vibra al guardar, al eliminar y al activar el ajuste; respeta cancelar, validar y apagar.');

  // Navegador sin la API, como Safari.
  const missing = await open(() => { delete Navigator.prototype.vibrate; });
  await goTo(missing.page, 'Ajustes');
  assert.equal(await vibrationSwitch(missing.page).isDisabled(), true);
  assert.equal(await vibrationSwitch(missing.page).isChecked(), false);
  await missing.page.getByText('No disponible en este navegador.', { exact: true }).waitFor();
  if (process.env.SCREENSHOT_DIR) await missing.page.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, 'ajustes-sin-vibracion.png') });
  await goTo(missing.page, 'Inicio');
  await addExpense(missing.page, 'Sin soporte');
  await openDetail(missing.page, 'Sin soporte');
  await remove(missing.page, true);
  await missing.page.waitForURL('**/expenses');
  assert.deepEqual(missing.errors, []);
  await missing.context.close();
  console.log('OK: sin la API, el ajuste se deshabilita con un mensaje y se puede guardar y eliminar.');
} finally {
  await browser.close();
}
