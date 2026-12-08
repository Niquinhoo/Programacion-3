// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Cámara propia con recuadro guía: solo dispara cuando el ticket está encuadrado, iluminado y nítido.
// La lógica (fases, permiso, disparo) vive en useCaptureFlow; acá solo se elige qué pantalla mostrar.
// Si la cámara falla, CaptureFailure ofrece la cámara del sistema o la galería.
import { createPortal } from 'react-dom';
import useShowModal from '../../hooks/useShowModal.js';
import useCaptureFlow from './useCaptureFlow.js';
import CaptureFailure from './CaptureFailure.jsx';
import CaptureIntro from './CaptureIntro.jsx';
import CaptureViewfinder from './CaptureViewfinder.jsx';

export default function ReceiptCapture({ onCapture, onClose, onSystemCamera, onGallery }) {
  const dialog = useShowModal();
  const { video, guide, camera, phase, flash, rejected, frame, openCamera, capture, failed } = useCaptureFlow({ onCapture });

  return createPortal(<dialog ref={dialog} className="capture-dialog" aria-label="Escanear ticket" onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <video ref={video} className="capture-video" playsInline muted autoPlay hidden={phase !== 'camera' || failed} />
    {phase === 'checking' && <p className="capture-hint centered" role="status">Preparando…</p>}
    {phase === 'intro' && !failed && <CaptureIntro onActivate={openCamera} onGallery={onGallery} onClose={onClose} />}
    {phase === 'camera' && !failed && <CaptureViewfinder
      guideRef={guide}
      starting={camera.status === 'starting'}
      quality={frame.quality}
      hold={frame.hold}
      rejected={rejected}
      showHelp={frame.showHelp}
      flash={flash}
      torch={camera.torch}
      onToggleTorch={camera.toggleTorch}
      onShutter={capture}
      onGallery={onGallery}
      onClose={onClose}
    />}
    {failed && <CaptureFailure status={camera.status} onSystemCamera={onSystemCamera} onRetry={openCamera} onGallery={onGallery} onClose={onClose} />}
  </dialog>, document.body);
}
