// US 5 del Sprint 4: comprueba cuándo la app pide vibrar y con qué variación.
// Reemplaza navigator.vibrate para registrar las llamadas: no demuestra que un equipo vibre.
// Correr sin .env (modo localStorage) para no escribir en Firestore.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { VIBRATION_PATTERNS as P, VIBRATIONS } from '../src/services/vibration.js';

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

const button = (page, name) => page.getByRole('button', { name, exact: true });
const goTo = (page, tab) => page.getByRole('link', { name: tab, exact: true }).click();
const sheetClosed = (page) => page.getByTestId('expense-sheet').waitFor({ state: 'detached' });
const vibrationSwitch = (page) => page.getByRole('switch', { name: 'Vibración', exact: true });

async function addExpense(page, name) {
  await button(page, 'Cargar un gasto').click();
  await page.getByPlaceholder('Ej.: Supermercado').fill(name);
  await page.getByPlaceholder('Ej.: 25000,50').fill('10');
  await button(page, 'Guardar').click();
  await sheetClosed(page);
}

async function openDetail(page, name) {
  await goTo(page, 'Gastos');
  await page.locator('.listing-page').getByRole('link', { name: new RegExp(`Ver detalle de ${name}`) }).click();
  await page.getByRole('heading', { name, exact: true }).waitFor();
}

async function remove(page, accept) {
  page.once('dialog', (dialog) => (accept ? dialog.accept() : dialog.dismiss()));
  await button(page, 'Eliminar gasto').click();
}

try {
  // Navegador con la API: las llamadas quedan en window.__vibrations.
  const supported = await open(() => {
    window.__vibrations = [];
    Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: (pattern) => { window.__vibrations.push(pattern); return true; } });
  });
  const { page } = supported;
  const calls = () => page.evaluate(() => window.__vibrations.splice(0));
  const expect = async (patterns, message) => assert.deepEqual(await calls(), patterns, message);

  await page.getByRole('heading', { name: 'Movimientos recientes', exact: true }).waitFor();
  await expect([], 'No vibrar al abrir la app.');

  // Alta: apertura, selección, error y guardado.
  await button(page, 'Cargar un gasto').click();
  await expect([P.open], 'Abrir el formulario.');
  await button(page, 'Notas opcionales').click();
  await expect([P.tap], 'Botón sin variación propia.');
  await page.getByText('Transporte', { exact: true }).click();
  await expect([P.select], 'Elegir categoría, una sola vez.');
  await page.getByPlaceholder('Ej.: Supermercado').click();
  await expect([], 'Los campos de texto no vibran.');
  await button(page, 'Guardar').click();
  await page.getByRole('alert').waitFor();
  await expect([P.error], 'Formulario inválido: solo la variación de error.');
  await page.getByPlaceholder('Ej.: Supermercado').fill('Con vibración');
  await page.getByPlaceholder('Ej.: 25000,50').fill('10');
  await page.locator('form').evaluate((form) => { form.requestSubmit(); form.requestSubmit(); });
  await sheetClosed(page);
  await expect([P.saved], 'Un pulso al guardar, aunque se envíe dos veces.');
  await button(page, 'Cargar un gasto').click();
  await button(page, 'Volver').click();
  await sheetClosed(page);
  await expect([P.open, P.close], 'Volver usa la variación de cierre.');

  // Navegación, filtros, detalle y baja.
  await page.getByRole('link', { name: 'Ver todos' }).click();
  await expect([P.navigate]);
  await goTo(page, 'Inicio');
  await goTo(page, 'Gastos');
  await expect([P.navigate, P.navigate]);
  await button(page, 'Hoy').click();
  await button(page, 'Filtrar por categoría').click();
  await button(page, 'Transporte').click();
  await expect([P.select, P.select, P.select]);
  await page.locator('.listing-page').getByRole('link', { name: /Ver detalle de Con vibración/ }).click();
  await expect([P.open]);
  await remove(page, false);
  await expect([P.warning], 'Cancelar deja solo la advertencia.');
  await remove(page, true);
  await page.waitForURL('**/expenses');
  await expect([P.warning, P.removed]);
  await sheetClosed(page);

  // Ajustes y laboratorio.
  await goTo(page, 'Ajustes');
  await calls();
  await button(page, 'Seguridad').click();
  await expect([P.tap]);
  await button(page, 'Probar vibraciones').click();
  await expect([P.open]);
  if (process.env.SCREENSHOT_DIR) {
    await page.waitForTimeout(200);
    await page.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, 'laboratorio.png') });
  }
  for (const { label, pattern } of VIBRATIONS) {
    await button(page, `Probar ${label}`).click();
    await expect([pattern], `Variación ${label}, sin toque previo.`);
  }
  const custom = page.getByLabel('Patrón propio (vibrar, pausa, vibrar…)');
  await custom.fill('300, 100, 30');
  await button(page, 'Probar patrón').click();
  await expect([[300, 100, 30]]);
  await custom.fill('abc');
  await button(page, 'Probar patrón').click();
  await page.getByRole('alert').filter({ hasText: 'números enteros' }).waitFor();
  await expect([], 'Un patrón inválido no vibra.');
  await button(page, 'Detener').click();
  await expect([0]);
  await page.goBack();
  await sheetClosed(page);
  assert.match(page.url(), /\/settings$/, 'Atrás cierra el laboratorio y queda en Ajustes.');
  await calls();

  // Ajuste apagado: ningún botón vibra.
  assert.equal(await vibrationSwitch(page).isChecked(), true, 'Activada por defecto.');
  await vibrationSwitch(page).click();
  await expect([], 'Apagarla no vibra.');
  await page.reload();
  assert.equal(await vibrationSwitch(page).isChecked(), false, 'La preferencia se conserva al recargar.');
  await goTo(page, 'Inicio');
  await addExpense(page, 'Sin vibración');
  await openDetail(page, 'Sin vibración');
  await remove(page, true);
  await page.waitForURL('**/expenses');
  await sheetClosed(page);
  await expect([], 'Apagada, no vibra ningún botón.');
  await goTo(page, 'Ajustes');
  await button(page, 'Probar vibraciones').click();
  await button(page, 'Probar Larga').click();
  await expect([P.long], 'El laboratorio es una prueba explícita.');
  await button(page, 'Volver').click();
  await sheetClosed(page);
  await expect([]);
  await vibrationSwitch(page).click();
  await expect([P.saved], 'Al activarla vibra una vez como prueba.');
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, 'ajustes-con-vibracion.png') });
  assert.deepEqual(supported.errors, []);
  await supported.context.close();
  console.log(`OK: cada botón pide su variación, el laboratorio reproduce las ${VIBRATIONS.length} y el ajuste apagado las silencia.`);

  // Navegador sin la API, como Safari.
  const missing = await open(() => { delete Navigator.prototype.vibrate; });
  await goTo(missing.page, 'Ajustes');
  assert.equal(await vibrationSwitch(missing.page).isDisabled(), true);
  assert.equal(await vibrationSwitch(missing.page).isChecked(), false);
  await missing.page.getByText('No disponible en este navegador.', { exact: true }).waitFor();
  if (process.env.SCREENSHOT_DIR) await missing.page.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, 'ajustes-sin-vibracion.png') });
  await button(missing.page, 'Probar vibraciones').click();
  await missing.page.getByText('Este navegador no admite vibración.', { exact: false }).waitFor();
  assert.equal(await button(missing.page, 'Probar Toque').isDisabled(), true);
  assert.equal(await button(missing.page, 'Probar patrón').isDisabled(), true);
  await button(missing.page, 'Volver').click();
  await sheetClosed(missing.page);
  await goTo(missing.page, 'Inicio');
  await addExpense(missing.page, 'Sin soporte');
  await openDetail(missing.page, 'Sin soporte');
  await remove(missing.page, true);
  await missing.page.waitForURL('**/expenses');
  assert.deepEqual(missing.errors, []);
  await missing.context.close();
  console.log('OK: sin la API, los controles de vibración se deshabilitan y se puede guardar y eliminar.');
} finally {
  await browser.close();
}
