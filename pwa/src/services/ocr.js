// [CAPA SERVICIO — habla con el exterior (Firestore, Cloudinary, Worker, navegador). Sin JSX.]
// Único punto de la app que usa Tesseract.js.
// La librería y el modelo de español se cargan recién cuando alguien escanea un ticket:
// la primera vez se descargan (varios MB) y Tesseract los guarda en IndexedDB para las siguientes.
import { binarize, toGray } from '../utils/imageQuality.js';

let workerPromise = null;
let progressListener = null;

async function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, PSM } = await import('tesseract.js');
      const worker = await createWorker('spa', 1, {
        logger: (message) => progressListener?.(message),
      });
      // Un ticket es una columna de renglones de distinto tamaño.
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN, preserve_interword_spaces: '1', user_defined_dpi: '300' });
      return worker;
    })().catch((error) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

// Empieza a descargar el modelo mientras la persona encuadra, para ganar tiempo.
export function warmUpOcr() {
  getWorker().catch((error) => console.warn('No se pudo preparar el OCR.', error));
}

// Escala de grises, ancho cómodo para Tesseract y umbral adaptativo contra sombras.
export function prepareForOcr(source, { targetWidth = 1400 } = {}) {
  const sourceWidth = source.width;
  const sourceHeight = source.height;
  const scale = Math.min(2, targetWidth / sourceWidth);
  const width = Math.round(sourceWidth * scale);
  const height = Math.round(sourceHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  const image = context.getImageData(0, 0, width, height);
  const bw = binarize(toGray(image.data, width, height), width, height);
  for (let i = 0, p = 0; i < bw.length; i++, p += 4) {
    image.data[p] = image.data[p + 1] = image.data[p + 2] = bw[i];
    image.data[p + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

// onProgress recibe un número de 0 a 1 que combina la descarga del modelo y la lectura.
export async function recognizeReceipt(source, { onProgress } = {}) {
  // Sin conexión solo funciona si el modelo ya se descargó alguna vez; si no, getWorker() falla.
  progressListener = ({ status, progress }) => {
    if (!onProgress) return;
    if (status === 'recognizing text') onProgress(0.3 + progress * 0.7);
    else if (/loading|initializ/.test(status)) onProgress(Math.min(0.3, progress * 0.3));
  };
  try {
    const worker = await getWorker();
    const { data } = await worker.recognize(prepareForOcr(source));
    onProgress?.(1);
    return { text: data.text, confidence: data.confidence };
  } finally {
    progressListener = null;
  }
}
