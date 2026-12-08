// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
import { useCallback, useEffect, useRef, useState } from 'react';
import { readReceiptWithAi } from '../../services/aiReceipt.js';
import { getIdToken } from '../../services/firebase.js';
import { isImageFile, optimizeImage } from '../../services/image.js';
import { recognizeReceipt, warmUpOcr } from '../../services/ocr.js';
import { checkQuality, fileToTicketCanvas, toJpegBlob, toTicketCanvas } from '../../services/ticketCanvas.js';
import { readTicket } from '../../utils/receipt/index.js';
import { scanErrorMessage, scanResultMessage } from './scanMessages.js';
import useVibration from '../../hooks/useVibration.js';

const IDLE = { status: 'idle', progress: 0, result: null, message: '' };
const VIBRATION_BY_STATUS = { ok: 'scanned', review: 'review', failed: 'scanFailed' };

// Orquesta la foto del ticket: optimiza el comprobante para Cloudinary y lee los datos con OCR (o IA si duda).
// La pantalla solo recibe el estado y los datos propuestos; no toca canvas, Tesseract ni archivos.
// onResult se llama una sola vez por lectura, con los datos propuestos (también si no se encontró el total).
export default function useReceiptScanner({ onResult } = {}) {
  const { play } = useVibration();
  const onResultRef = useRef(onResult);
  useEffect(() => { onResultRef.current = onResult; });
  const [receipt, setReceipt] = useState(null); // { blob, previewUrl, originalBytes, optimizedBytes, source }
  const [scan, setScan] = useState(IDLE);
  // Cada lectura tiene un número; si llega otra (o se cierra el formulario), la anterior deja de escribir estado.
  const job = useRef(0);

  const clear = useCallback(() => {
    job.current++;
    setReceipt(null);
    setScan(IDLE);
  }, []);

  useEffect(() => () => { job.current++; }, []);
  // Libera la vista previa anterior al reemplazarla, quitarla o cerrar el formulario.
  useEffect(() => () => { if (receipt) URL.revokeObjectURL(receipt.previewUrl); }, [receipt]);

  const fail = useCallback((message) => {
    setScan({ ...IDLE, status: 'failed', message });
    play('scanFailed');
  }, [play]);

  const process = useCallback(async (canvas, originalBlob, source) => {
    const id = ++job.current;
    const current = () => id === job.current;
    const patch = (changes) => { if (current()) setScan((state) => ({ ...state, ...changes })); };
    setScan({ status: 'reading', progress: 0, result: null, message: 'Optimizando la foto…' });
    try {
      const optimized = await optimizeImage(await toJpegBlob(canvas), { maxWidth: canvas.width });
      if (!current()) return;
      setReceipt({ blob: optimized.blob, previewUrl: URL.createObjectURL(optimized.blob), originalBytes: originalBlob.size, optimizedBytes: optimized.optimizedBytes, source });

      // La galería no pasa por el recuadro guía: se controla la calidad acá.
      const quality = source === 'camera' ? { ok: true } : checkQuality(canvas);
      patch({ message: 'Leyendo el ticket…' });
      const { result, engine, confidence, aiFailed } = await readTicket({
        ocr: () => recognizeReceipt(canvas, { onProgress: (progress) => patch({ progress }) }),
        ai: async (ocrConfidence) => {
          if (!current()) return null;
          patch({ message: 'Revisando el ticket con IA…' });
          return readReceiptWithAi(await toJpegBlob(canvas), { getToken: getIdToken, ocrConfidence });
        },
      });
      if (!current()) return;
      // Para medir cuántas lecturas resuelve cada motor.
      console.info('Ticket leído', { engine, confidence, status: result.status });
      if (!quality.ok && result.status !== 'failed') { result.status = 'review'; result.reasons.push('low-quality'); }
      setScan({ status: result.status, progress: 1, result, message: scanResultMessage(result.status, quality, aiFailed) });
      onResultRef.current?.(result);
      play(VIBRATION_BY_STATUS[result.status]);
    } catch (error) {
      if (!current()) return;
      console.warn('No se pudo leer el ticket.', error);
      fail(scanErrorMessage(!navigator.onLine));
    }
  }, [play, fail]);

  const processCanvas = useCallback(async (canvas) => {
    process(toTicketCanvas(canvas), await toJpegBlob(canvas), 'camera');
  }, [process]);

  const processFile = useCallback(async (file) => {
    if (!file) return;
    if (!isImageFile(file)) { fail('El archivo elegido no es una imagen.'); return; }
    try {
      process(await fileToTicketCanvas(file), file, 'file');
    } catch (error) {
      console.warn('No se pudo abrir la imagen.', error);
      fail('No se pudo abrir la imagen. Probá con otra.');
    }
  }, [process, fail]);

  return { receipt, scan, processCanvas, processFile, clear, warmUp: warmUpOcr };
}
