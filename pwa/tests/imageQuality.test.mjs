import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeFrame, binarize, evaluateQuality, mapRectToSource, QUALITY_THRESHOLDS, toGray } from '../src/utils/imageQuality.js';

const W = 120;
const H = 160;

// Simula un ticket: papel claro con renglones de "letras" oscuras.
function ticket({ paper = 225, ink = 30, blur = false } = {}) {
  const gray = new Uint8ClampedArray(W * H).fill(paper);
  for (let y = 10; y < H - 10; y += 8) {
    for (let x = 8; x < W - 8; x++) if ((x >> 1) % 3 !== 0 && y % 16 < 8) for (let dy = 0; dy < 3; dy++) gray[(y + dy) * W + x] = ink;
  }
  if (!blur) return gray;
  // Desenfoque de caja fuerte: borra los bordes de las letras.
  const out = new Uint8ClampedArray(gray.length);
  const r = 3;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sum = 0; let n = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const xx = x + dx; const yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < W && yy < H) { sum += gray[yy * W + xx]; n++; }
    }
    out[y * W + x] = sum / n;
  }
  return out;
}

test('convierte RGBA a grises', () => {
  assert.deepEqual([...toGray(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]), 2, 1)], [255, 0]);
});

test('un ticket nítido y bien iluminado se acepta', () => {
  assert.deepEqual(evaluateQuality(analyzeFrame(ticket(), W, H)), { ok: true, issue: null, message: 'Perfecto, no te muevas.' });
});

test('detecta poca luz, reflejo, recuadro vacío, desenfoque y movimiento', () => {
  assert.equal(evaluateQuality(analyzeFrame(ticket({ paper: 60, ink: 10 }), W, H)).issue, 'dark');
  assert.equal(evaluateQuality(analyzeFrame(new Uint8ClampedArray(W * H).fill(255), W, H)).issue, 'glare');
  assert.equal(evaluateQuality(analyzeFrame(new Uint8ClampedArray(W * H).map((_, i) => ((Math.floor((i % W) / 60) + Math.floor(i / W / 80)) % 2 ? 200 : 70)), W, H)).issue, 'empty');
  assert.equal(evaluateQuality(analyzeFrame(ticket({ blur: true }), W, H)).issue, 'blur');
  const moved = ticket().map((value) => 255 - value);
  assert.equal(evaluateQuality(analyzeFrame(ticket(), W, H, moved)).issue, 'moving');
});

test('los umbrales se pueden ajustar sin tocar el algoritmo', () => {
  const metrics = analyzeFrame(ticket(), W, H);
  assert.equal(evaluateQuality(metrics, { ...QUALITY_THRESHOLDS, minSharpness: Infinity }).issue, 'blur');
});

test('mapea el recuadro de la pantalla al video recortado por object-fit: cover', () => {
  // Video 1920x1080 en una pantalla vertical 390x844: se recortan los costados.
  const rect = mapRectToSource({ x: 45, y: 122, width: 300, height: 600 }, { width: 390, height: 844 }, { width: 1920, height: 1080 });
  const scale = 844 / 1080;
  assert.equal(rect.width, Math.round(300 / scale));
  assert.equal(rect.height, Math.round(600 / scale));
  assert.equal(rect.x, Math.round((45 - (390 - 1920 * scale) / 2) / scale));
  assert.equal(rect.y, Math.round(122 / scale));
});

test('el umbral adaptativo separa tinta y papel aun con una sombra', () => {
  const shaded = ticket().map((value, i) => Math.max(0, value - (i % W) * 0.8));
  const bw = binarize(shaded, W, H);
  assert.ok(bw.every((value) => value === 0 || value === 255));
  const ink = ticket().reduce((count, value, i) => count + (value < 100 && bw[i] === 0 ? 1 : 0), 0);
  const inkTotal = ticket().filter((value) => value < 100).length;
  assert.ok(ink / inkTotal > 0.9, `tinta detectada ${ink}/${inkTotal}`);
  const paperShaded = ticket().reduce((count, value, i) => count + (value > 200 && i % W > W / 2 && bw[i] === 255 ? 1 : 0), 0);
  assert.ok(paperShaded > 0);
});
