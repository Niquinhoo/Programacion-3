// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useCamera, { cameraPermissionState, cameraSupport } from '../../hooks/useCamera.js';
import useFrameAnalysis from './useFrameAnalysis.js';
import useVibration from '../../hooks/useVibration.js';
import { checkQuality, grabGuide } from '../../services/ticketCanvas.js';
import CaptureFailure, { CAMERA_FAILURES } from './CaptureFailure.jsx';
import CaptureIntro from './CaptureIntro.jsx';
import CaptureViewfinder from './CaptureViewfinder.jsx';

// Cámara propia con recuadro guía: solo dispara cuando el ticket está encuadrado, iluminado y nítido.
// Fases: checking (mira el permiso) → intro (explica, si hace falta pedirlo) → camera. Si la cámara falla,
// CaptureFailure ofrece la cámara del sistema o la galería.
export default function ReceiptCapture({ onCapture, onClose, onSystemCamera, onGallery }) {
  const dialog = useRef(null);
  const video = useRef(null);
  const guide = useRef(null);
  const { status, start, stop, torch, toggleTorch } = useCamera();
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

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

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

  // Control final sobre la foto real a resolución completa, antes de entregarla.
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

  const failed = Object.hasOwn(CAMERA_FAILURES, status);

  return createPortal(<dialog ref={dialog} className="capture-dialog" aria-label="Escanear ticket" onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <video ref={video} className="capture-video" playsInline muted autoPlay hidden={phase !== 'camera' || failed} />
    {phase === 'checking' && <p className="capture-hint centered" role="status">Preparando…</p>}
    {phase === 'intro' && !failed && <CaptureIntro onActivate={openCamera} onGallery={onGallery} onClose={onClose} />}
    {phase === 'camera' && !failed && <CaptureViewfinder
      guideRef={guide}
      starting={status === 'starting'}
      quality={frame.quality}
      hold={frame.hold}
      rejected={rejected}
      showHelp={frame.showHelp}
      flash={flash}
      torch={torch}
      onToggleTorch={toggleTorch}
      onShutter={capture}
      onGallery={onGallery}
      onClose={onClose}
    />}
    {failed && <CaptureFailure status={status} onSystemCamera={onSystemCamera} onRetry={openCamera} onGallery={onGallery} onClose={onClose} />}
  </dialog>, document.body);
}
