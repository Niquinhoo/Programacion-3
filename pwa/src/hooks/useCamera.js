// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
import { useCallback, useEffect, useRef, useState } from 'react';

// Encapsula getUserMedia para la cámara guiada del escáner.
// status: idle → starting → live | denied | unavailable | insecure | error
export function cameraSupport(target = globalThis) {
  if (!target.isSecureContext) return 'insecure';
  return typeof target.navigator?.mediaDevices?.getUserMedia === 'function' ? 'supported' : 'unavailable';
}

// Si la persona ya dio permiso no hace falta repetir la explicación previa.
export async function cameraPermissionState() {
  try {
    const status = await navigator.permissions.query({ name: 'camera' });
    return status.state; // granted | prompt | denied
  } catch {
    return 'prompt'; // Firefox y Safari viejos no permiten consultar la cámara.
  }
}

export default function useCamera() {
  const [status, setStatus] = useState('idle');
  const [torch, setTorch] = useState({ available: false, on: false });
  const streamRef = useRef(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setTorch({ available: false, on: false });
    setStatus('idle');
  }, []);

  const start = useCallback(async (video) => {
    const support = cameraSupport();
    if (support !== 'supported') { setStatus(support); return false; }
    setStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      video.srcObject = stream;
      await video.play();
      const track = stream.getVideoTracks()[0];
      const capabilities = track.getCapabilities?.() ?? {};
      setTorch({ available: Boolean(capabilities.torch), on: false });
      // Enfoque continuo donde el navegador lo permite (Chrome en Android).
      if (capabilities.focusMode?.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
      setStatus('live');
      return true;
    } catch (error) {
      stop();
      if (error.name === 'NotAllowedError' || error.name === 'SecurityError') setStatus('denied');
      else if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') setStatus('unavailable');
      else { console.warn('No se pudo abrir la cámara.', error); setStatus('error'); }
      return false;
    }
  }, [stop]);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const on = !torch.on;
    try {
      await track.applyConstraints({ advanced: [{ torch: on }] });
      setTorch((current) => ({ ...current, on }));
    } catch {
      setTorch({ available: false, on: false });
    }
  }, [torch.on]);

  useEffect(() => stop, [stop]);

  return { status, start, stop, torch, toggleTorch };
}
