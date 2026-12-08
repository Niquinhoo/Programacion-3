// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
import { useCallback, useRef, useState } from 'react';
import { isImageFile, optimizeImage } from '../../services/image.js';
import { toJpegBlob } from '../../services/ticketCanvas.js';
import useVibration from '../../hooks/useVibration.js';

// Foto para cambiar el comprobante desde el detalle: igual que en el alta (1200 px, WebP 0,6), pero sin OCR,
// porque el gasto ya tiene sus datos. Devuelve el Blob optimizado a onPhoto; la pantalla no toca canvas ni archivos.
export default function useReceiptPhoto({ onPhoto }) {
  const { play } = useVibration();
  const [state, setState] = useState({ status: 'idle', message: '' }); // idle | processing | failed
  const onPhotoRef = useRef(onPhoto);
  onPhotoRef.current = onPhoto;

  const process = useCallback(async (getBlob) => {
    setState({ status: 'processing', message: 'Optimizando la foto…' });
    try {
      const { blob } = await optimizeImage(await getBlob());
      setState({ status: 'idle', message: '' });
      onPhotoRef.current(blob);
    } catch (error) {
      console.warn('No se pudo preparar el comprobante.', error);
      setState({ status: 'failed', message: error.code === 'decode' ? error.message : 'No se pudo preparar la foto. Probá con otra.' });
      play('scanFailed');
    }
  }, [play]);

  const fromCanvas = useCallback((canvas) => process(() => toJpegBlob(canvas)), [process]);
  const fromFile = useCallback((file) => {
    if (!file) return;
    if (!isImageFile(file)) { setState({ status: 'failed', message: 'El archivo elegido no es una imagen.' }); play('scanFailed'); return; }
    process(() => Promise.resolve(file));
  }, [process, play]);

  return { ...state, fromCanvas, fromFile };
}
