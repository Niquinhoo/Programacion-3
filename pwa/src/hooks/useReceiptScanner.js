import { useCallback, useEffect, useRef, useState } from 'react';
import { isImageFile, optimizeImage } from '../services/image.js';
import { recognizeReceipt, warmUpOcr } from '../services/ocr.js';
import { analyzeFrame, evaluateQuality, toGray } from '../utils/imageQuality.js';
import { parseReceipt } from '../utils/receipt.js';
import useVibration from './useVibration.js';

const IDLE = { status: 'idle', progress: 0, result: null, message: '' };
const MAX_OCR_SOURCE = 2200;

const toBlob = (canvas) => new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo procesar la foto.'))), 'image/jpeg', 0.92));

async function fileToCanvas(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_OCR_SOURCE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas;
}

function checkCanvas(canvas) {
  const small = document.createElement('canvas');
  small.width = 360;
  small.height = Math.max(1, Math.round(canvas.height * 360 / canvas.width));
  const context = small.getContext('2d', { willReadFrequently: true });
  context.drawImage(canvas, 0, 0, small.width, small.height);
  const gray = toGray(context.getImageData(0, 0, small.width, small.height).data, small.width, small.height);
  return evaluateQuality(analyzeFrame(gray, small.width, small.height));
}

// Orquesta la foto del ticket: optimiza el comprobante para Cloudinary y lee los datos con OCR.
// La pantalla solo recibe el estado y los datos propuestos; no toca canvas, Tesseract ni archivos.
// onResult se llama una sola vez por lectura, con los datos propuestos (también si no se encontró el total).
export default function useReceiptScanner({ onResult } = {}) {
  const { play } = useVibration();
  const onResultRef = useRef(onResult);
  useEffect(() => { onResultRef.current = onResult; });
  const [receipt, setReceipt] = useState(null); // { blob, previewUrl, originalBytes, optimizedBytes, source }
  const [scan, setScan] = useState(IDLE);
  const job = useRef(0);

  const clear = useCallback(() => {
    job.current++;
    setReceipt(null);
    setScan(IDLE);
  }, []);

  useEffect(() => () => { job.current++; }, []);
  // Libera la vista previa anterior al reemplazarla, quitarla o cerrar el formulario.
  useEffect(() => () => { if (receipt) URL.revokeObjectURL(receipt.previewUrl); }, [receipt]);

  const process = useCallback(async (canvas, originalBlob, source) => {
    const id = ++job.current;
    setScan({ status: 'reading', progress: 0, result: null, message: 'Optimizando la foto…' });
    try {
      const optimized = await optimizeImage(originalBlob);
      if (id !== job.current) return;
      setReceipt({ blob: optimized.blob, previewUrl: URL.createObjectURL(optimized.blob), originalBytes: optimized.originalBytes, optimizedBytes: optimized.optimizedBytes, source });

      // La galería no pasa por el recuadro guía: se controla la calidad acá.
      const quality = source === 'camera' ? { ok: true } : checkCanvas(canvas);
      setScan((current) => ({ ...current, message: 'Leyendo el ticket…' }));
      const { text, confidence } = await recognizeReceipt(canvas, {
        onProgress: (progress) => { if (id === job.current) setScan((current) => ({ ...current, progress })); },
      });
      if (id !== job.current) return;
      const result = parseReceipt(text, confidence);
      if (!quality.ok && result.status !== 'failed') { result.status = 'review'; result.reasons.push('low-quality'); }
      const message = {
        ok: 'Ticket leído. Revisá y guardá.',
        review: quality.ok ? 'Leímos el ticket con dudas: revisá los campos marcados.' : `Leímos el ticket, pero la foto no es buena (${quality.message.split(':')[0].toLowerCase()}): revisá los campos marcados.`,
        failed: 'No encontramos el total. Probá con otra foto o cargalo a mano: el comprobante igual queda adjunto.',
      }[result.status];
      setScan({ status: result.status, progress: 1, result, message });
      onResultRef.current?.(result);
      play({ ok: 'scanned', review: 'review', failed: 'scanFailed' }[result.status]);
    } catch (error) {
      if (id !== job.current) return;
      console.warn('No se pudo leer el ticket.', error);
      const offline = !navigator.onLine;
      setScan({ status: 'failed', progress: 0, result: null, message: offline ? 'Sin conexión no se puede descargar el lector de tickets la primera vez. Cargá los datos a mano.' : 'No pudimos leer el ticket. Cargá los datos a mano o probá con otra foto.' });
      play('scanFailed');
    }
  }, [play]);

  const processCanvas = useCallback(async (canvas) => {
    process(canvas, await toBlob(canvas), 'camera');
  }, [process]);

  const processFile = useCallback(async (file) => {
    if (!file) return;
    if (!isImageFile(file)) {
      setScan({ ...IDLE, status: 'failed', message: 'El archivo elegido no es una imagen.' });
      play('scanFailed');
      return;
    }
    try {
      process(await fileToCanvas(file), file, 'file');
    } catch (error) {
      console.warn('No se pudo abrir la imagen.', error);
      setScan({ ...IDLE, status: 'failed', message: 'No se pudo abrir la imagen. Probá con otra.' });
      play('scanFailed');
    }
  }, [process, play]);

  return { receipt, scan, processCanvas, processFile, clear, warmUp: warmUpOcr };
}
