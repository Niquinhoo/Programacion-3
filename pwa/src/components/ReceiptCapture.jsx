import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useCamera, { cameraPermissionState, cameraSupport } from '../hooks/useCamera.js';
import useVibration from '../hooks/useVibration.js';
import { isCloudinaryConfigured } from '../services/cloudinary.js';
import { analyzeFrame, evaluateQuality, mapRectToSource, QUALITY_MESSAGES, toGray } from '../utils/imageQuality.js';
import Icon from './Icon.jsx';

const ANALYSIS_WIDTH = 360;
const ANALYSIS_EVERY_MS = 200;
const HOLD_MS = 900; // Tiempo que el encuadre tiene que estar bien antes del disparo automático.
const HELP_AFTER_MS = 15000;

// Copia el recuadro guía del video a un canvas, al ancho pedido (o a resolución completa).
function grabGuide(video, guide, width) {
  const videoBox = video.getBoundingClientRect();
  const guideBox = guide.getBoundingClientRect();
  const source = mapRectToSource(
    { x: guideBox.left - videoBox.left, y: guideBox.top - videoBox.top, width: guideBox.width, height: guideBox.height },
    { width: videoBox.width, height: videoBox.height },
    { width: video.videoWidth, height: video.videoHeight },
  );
  const scale = width ? width / source.width : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(video, source.x, source.y, source.width, source.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function measure(canvas, previous) {
  const { width, height } = canvas;
  const gray = toGray(canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, width, height).data, width, height);
  return { gray, metrics: analyzeFrame(gray, width, height, previous) };
}

// Cámara propia con recuadro guía: solo dispara cuando el ticket está encuadrado, iluminado y nítido.
// Si la cámara no está disponible o se rechaza el permiso, ofrece la cámara del sistema o la galería.
export default function ReceiptCapture({ onCapture, onClose, onSystemCamera, onGallery }) {
  const dialog = useRef(null);
  const video = useRef(null);
  const guide = useRef(null);
  const { status, start, stop, torch, toggleTorch } = useCamera();
  const { play } = useVibration();
  const [phase, setPhase] = useState('checking'); // checking | intro | camera
  const [quality, setQuality] = useState({ ok: false, issue: 'empty', message: QUALITY_MESSAGES.empty });
  const [hold, setHold] = useState(0);
  const [flash, setFlash] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [rejected, setRejected] = useState('');

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const openCamera = useCallback(async () => {
    setPhase('camera');
    await start(video.current);
  }, [start]);

  // Pre-Permission Dialog: se explica para qué es la cámara antes del diálogo del navegador,
  // salvo que el permiso ya esté dado o no haya cámara que pedir.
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

  const capture = useCallback(() => {
    if (!video.current?.videoWidth) return;
    const full = grabGuide(video.current, guide.current, 0);
    // Control final sobre la foto real, a la misma escala que el análisis en vivo.
    const small = document.createElement('canvas');
    small.width = ANALYSIS_WIDTH;
    small.height = Math.round(full.height * ANALYSIS_WIDTH / full.width);
    small.getContext('2d', { willReadFrequently: true }).drawImage(full, 0, 0, small.width, small.height);
    const result = evaluateQuality(measure(small).metrics);
    if (!result.ok) {
      play('scanFailed');
      setRejected(result.message);
      setHold(0);
      return;
    }
    play('capture');
    setFlash(true);
    stop();
    setTimeout(() => onCapture(full), 180);
  }, [onCapture, play, stop]);
  // El bucle de análisis usa siempre la última versión sin reiniciarse en cada render.
  const captureRef = useRef(capture);
  useLayoutEffect(() => { captureRef.current = capture; });

  // Análisis en vivo del recuadro.
  useEffect(() => {
    if (status !== 'live') return undefined;
    let timer;
    let previous = null;
    let goodSince = 0;
    let wasOk = false;
    const startedAt = performance.now();
    function tick() {
      const element = video.current;
      if (element?.readyState >= 2 && guide.current) {
        const { gray, metrics } = measure(grabGuide(element, guide.current, ANALYSIS_WIDTH), previous);
        previous = gray;
        const result = evaluateQuality(metrics);
        setQuality(result);
        const now = performance.now();
        if (result.ok) {
          if (!wasOk) { play('framed'); setRejected(''); }
          goodSince ||= now;
          const progress = Math.min(1, (now - goodSince) / HOLD_MS);
          setHold(progress);
          if (progress >= 1) { goodSince = 0; captureRef.current(); }
        } else {
          goodSince = 0;
          setHold(0);
        }
        wasOk = result.ok;
        if (now - startedAt > HELP_AFTER_MS) setShowHelp(true);
      }
      timer = setTimeout(tick, ANALYSIS_EVERY_MS);
    }
    tick();
    return () => clearTimeout(timer);
  }, [status, play]);

  const failed = ['denied', 'unavailable', 'insecure', 'error'].includes(status);
  const failure = {
    denied: { title: 'La cámara está bloqueada', text: 'Podés habilitarla desde el candado de la barra de direcciones (Permisos → Cámara) y volver a intentar. Mientras tanto, usá la cámara del sistema o una foto de la galería.' },
    unavailable: { title: 'No encontramos una cámara', text: 'Este navegador o equipo no ofrece cámara. Elegí una foto de la galería.' },
    insecure: { title: 'La cámara necesita HTTPS', text: 'Abrí la versión publicada de la app para usar la cámara guiada. Podés elegir una foto de la galería.' },
    error: { title: 'No se pudo abrir la cámara', text: 'Puede estar en uso por otra app. Cerrala y probá de nuevo, o usá la galería.' },
  }[status];

  return createPortal(<dialog ref={dialog} className="capture-dialog" aria-label="Escanear ticket" onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <video ref={video} className="capture-video" playsInline muted autoPlay hidden={phase !== 'camera' || failed} />
    {phase === 'camera' && !failed && <>
      <div className="capture-overlay">
        <div ref={guide} className={`capture-guide${quality.ok ? ' ready' : ''}`} style={{ '--hold': hold }}>
          <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
          <span className="scan-line" aria-hidden="true" />
        </div>
      </div>
      <p className={`capture-hint${quality.ok ? ' ready' : ''}${rejected ? ' rejected' : ''}`} role="status" aria-live="polite">
        {status === 'starting' ? 'Abriendo la cámara…' : rejected || quality.message}
      </p>
      <div className="capture-top">
        <button type="button" className="capture-icon" data-vibration="close" aria-label="Cerrar cámara" onClick={onClose}><Icon name="close" size={26} /></button>
        <span>Encuadrá el ticket completo</span>
        {torch.available
          ? <button type="button" className={`capture-icon${torch.on ? ' on' : ''}`} aria-pressed={torch.on} aria-label="Linterna" onClick={toggleTorch}><Icon name="flash-outline" size={22} /></button>
          : <span className="capture-icon-spacer" />}
      </div>
      <div className="capture-bottom">
        <button type="button" className="capture-side" data-vibration="open" onClick={onGallery}><Icon name="images-outline" size={22} /><span>Galería</span></button>
        <button type="button" className="shutter" data-vibration="none" disabled={!quality.ok} aria-label={quality.ok ? 'Tomar foto' : 'Tomar foto (esperá a que el encuadre esté listo)'} onClick={capture}><svg className="shutter-ring" viewBox="0 0 78 78" aria-hidden="true"><circle cx="39" cy="39" r="36" pathLength="100" style={{ strokeDashoffset: 100 - hold * 100 }} /></svg><span /></button>
        <span className="capture-side capture-tip">{quality.ok ? 'Disparo automático' : 'Se dispara solo'}</span>
      </div>
      {showHelp && !quality.ok && <button type="button" className="capture-help" onClick={onClose}>¿No sale? Cargá los datos a mano</button>}
      {flash && <span className="capture-flash" aria-hidden="true" />}
    </>}
    {phase === 'intro' && !failed && <section className="capture-panel">
      <span className="capture-panel-icon"><Icon name="scan-outline" size={40} /></span>
      <h2>Escaneá el ticket</h2>
      <p>Vamos a usar la cámara solo mientras esta pantalla esté abierta, para leer el comercio y el total.{isCloudinaryConfigured && ' La foto se guarda como comprobante del gasto.'}</p>
      <ul className="capture-tips">
        <li><Icon name="document-text-outline" size={20} />Ticket estirado, sin pliegues, sobre un fondo oscuro.</li>
        <li><Icon name="flash-outline" size={20} />Buena luz y sin reflejos.</li>
        <li><Icon name="scan-outline" size={20} />Que entre completo en el recuadro: la foto se toma sola cuando está nítida.</li>
      </ul>
      <button type="button" className="button" onClick={openCamera}><Icon name="camera-outline" size={22} />Activar cámara</button>
      <button type="button" className="text-button centered" onClick={onGallery}>Elegir de la galería</button>
      <button type="button" className="text-button centered muted-button" data-vibration="close" onClick={onClose}>Ahora no</button>
    </section>}
    {failed && <section className="capture-panel">
      <span className="capture-panel-icon warn"><Icon name="alert-circle-outline" size={40} /></span>
      <h2>{failure.title}</h2>
      <p>{failure.text}</p>
      {status !== 'insecure' && status !== 'unavailable' && <button type="button" className="button" onClick={onSystemCamera}><Icon name="camera-outline" size={22} />Usar la cámara del sistema</button>}
      {status === 'error' && <button type="button" className="text-button centered" onClick={openCamera}>Reintentar</button>}
      <button type="button" className="text-button centered" onClick={onGallery}>Elegir de la galería</button>
      <button type="button" className="text-button centered muted-button" data-vibration="close" onClick={onClose}>Cargar a mano</button>
    </section>}
    {phase === 'checking' && <p className="capture-hint centered" role="status">Preparando…</p>}
  </dialog>, document.body);
}
