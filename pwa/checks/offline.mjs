import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require(process.env.PLAYWRIGHT_MODULE || resolve(process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }
const url = process.env.PWA_URL || 'http://127.0.0.1:4173';
const browser = await playwright.chromium.launch({ headless: true });

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('heading', { name: 'Movimientos recientes', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Cargar un gasto', exact: true }).click();
  await page.getByPlaceholder('Ej.: Supermercado').fill('Alta sin conexión');
  await page.getByPlaceholder('Ej.: 25000,50').fill('123,45');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByTestId('expense-sheet').waitFor({ state: 'detached' });
  await page.getByRole('link', { name: 'Gastos', exact: true }).click();
  await page.waitForURL('**/expenses');
  await page.locator('.listing-page').getByRole('link', { name: /Ver detalle de Alta sin conexión/ }).click();
  await page.getByRole('heading', { name: 'Alta sin conexión', exact: true }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'No se encontró el gasto', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await page.waitForURL('**/expenses');
  await page.getByRole('link', { name: 'Ajustes', exact: true }).click();
  await page.reload();
  await page.getByRole('heading', { name: 'Configuración', exact: true }).waitFor();
  console.log('OK: la interfaz se abre sin conexión y admite altas en memoria hasta recargar.');
} finally {
  await browser.close();
}
