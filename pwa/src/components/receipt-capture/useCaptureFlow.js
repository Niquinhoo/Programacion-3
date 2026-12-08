// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Flujo de la cámara guiada:
// - Fases: checking (mira el permiso) → intro (explica, si hace falta pedirlo) → camera.
// - Análisis de cada cuadro (useFrameAnalysis): vibra al encuadrar y dispara solo tras sostenerlo.
// - capture(): control final de calidad sobre la foto a resolución completa antes de entregarla.
import { useCallback, useEffect, useRef, useState } from 'react';
import useCamera, { cameraPermissionState, cameraSupport } from '../../hooks/useCamera.js';
import useVibration from '../../hooks/useVibration.js';
import { checkQuality, grabGuide } from '../../services/ticketCanvas.js';
import { CAMERA_FAILURES } from './CaptureFailure.jsx';
import useFrameAnalysis from './useFrameAnalysis.js';

export default function useCaptureFlow({ onCapture }) {
  const video = useRef(null);
  const guide = useRef(null);
  const camera = useCamera();
  const { status, start, stop } = camera;
  const { play } = useVibration();
  const [phase, setPhase] = useState('checking'); // checking | intro | camera
  const [flash, setFlash] = useState(false);
  const [rejected, setRejected] = useState('');
  const frame = useFrameAnalysis({
    live: status === 'live',
    video,
    guide,
    onFramed: () => { play('framed'); setRejected(''); },
    onSteady: capture,
  });

  const openCamera = useCallback(async () => {
    setPhase('camera');
    await start(video.current);
  }, [start]);

  // Se salta la intro si el permiso ya está dado.
  useEffect(() => {
    let active = true;
    (async () => {
      const support = cameraSupport();
      const state = support === 'supported' ? await cameraPermissionState() : 'prompt';
      if (!active) return;
      if (support === 'supported' && state === 'granted') openCamera();
      else setPhase('intro');
    })();
    return () => { active = false; };
  }, [openCamera]);

  function capture() {
    if (!video.current?.videoWidth) return;
    const full = grabGuide(video.current, guide.current);
    const result = checkQuality(full);
    if (!result.ok) {
      play('scanFailed');
      setRejected(result.message);
      frame.resetHold();
      return;
    }
    play('capture');
    setFlash(true);
    stop();
    setTimeout(() => onCapture(full), 180);
  }

  return { video, guide, camera, phase, flash, rejected, frame, openCamera, capture, failed: Object.hasOwn(CAMERA_FAILURES, status) };
}
