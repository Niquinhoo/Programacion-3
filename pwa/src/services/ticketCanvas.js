// [CAPA SERVICIO — habla con el exterior (Firestore, Cloudinary, Worker, navegador). Sin JSX.]
// Operaciones de <canvas> sobre la foto del ticket. Las comparten la cámara guiada (ReceiptCapture),
// la lectura (useReceiptScanner) y el cambio de comprobante (useReceiptPhoto). Las cuentas puras
// (tamaños, métricas de calidad) están en image.js e imageQuality.js, que se prueban sin navegador.
import { fitTicket } from './image.js';
import { analyzeFrame, evaluateQuality, mapRectToSource, toGray } from '../utils/imageQuality.js';

// Ancho al que se analiza la calidad: suficiente para medir nitidez y barato de recorrer cada 200 ms.
export const ANALYSIS_WIDTH = 360;

export const toJpegBlob = (canvas) => new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo procesar la foto.'))), 'image/jpeg', 0.92));

// Dibuja `source` (video, imagen o canvas) en un canvas nuevo del tamaño pedido.
// `crop` es el recorte de la fuente; sin él se usa la fuente entera.
function draw(source, width, height, { crop, readBack = false, smooth = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: readBack });
  if (smooth) context.imageSmoothingQuality = 'high'; // Solo para la foto que se guarda: el análisis en vivo prioriza velocidad.
  if (crop) context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
  else context.drawImage(source, 0, 0, width, height);
  return canvas;
}

// Toda foto, de cámara o galería, pasa a 720p antes de leerla y guardarla.
export function toTicketCanvas(source) {
  const { width, height } = fitTicket(source.width, source.height);
  return draw(source, width, height, { smooth: true });
}

export async function fileToTicketCanvas(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const canvas = toTicketCanvas(bitmap);
  bitmap.close?.();
  return canvas;
}

// Copia el recuadro guía del video a un canvas, al ancho pedido (o a resolución completa sin `width`).
export function grabGuide(video, guide, width) {
  const videoBox = video.getBoundingClientRect();
  const guideBox = guide.getBoundingClientRect();
  const crop = mapRectToSource(
    { x: guideBox.left - videoBox.left, y: guideBox.top - videoBox.top, width: guideBox.width, height: guideBox.height },
    { width: videoBox.width, height: videoBox.height },
    { width: video.videoWidth, height: video.videoHeight },
  );
  const scale = width ? width / crop.width : 1;
  return draw(video, Math.round(crop.width * scale), Math.round(crop.height * scale), { crop, readBack: true });
}

// Grises y métricas de un canvas ya chico. `previous` son los grises del cuadro anterior, para medir movimiento.
export function measureCanvas(canvas, previous = null) {
  const { width, height } = canvas;
  const gray = toGray(canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, width, height).data, width, height);
  return { gray, metrics: analyzeFrame(gray, width, height, previous) };
}

// Veredicto de calidad de una foto entera ({ ok, issue, message }), a la misma escala que el análisis en vivo.
export function checkQuality(canvas) {
  const small = draw(canvas, ANALYSIS_WIDTH, Math.max(1, Math.round(canvas.height * ANALYSIS_WIDTH / canvas.width)), { readBack: true });
  return evaluateQuality(measureCanvas(small).metrics);
}
