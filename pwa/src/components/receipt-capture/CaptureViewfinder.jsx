// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import Icon from '../Icon.jsx';

// Lo que se dibuja sobre el video: recuadro guía, aviso de calidad, linterna, obturador y salidas.
// Solo presenta; el análisis y el disparo los decide ReceiptCapture con useFrameAnalysis.
export default function CaptureViewfinder({ guideRef, starting, quality, hold, rejected, showHelp, flash, torch, onToggleTorch, onShutter, onGallery, onClose }) {
  return <>
    <div className="capture-overlay">
      <div ref={guideRef} className={`capture-guide${quality.ok ? ' ready' : ''}`} style={{ '--hold': hold }}>
        <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
        <span className="scan-line" aria-hidden="true" />
      </div>
    </div>
    <p className={`capture-hint${quality.ok ? ' ready' : ''}${rejected ? ' rejected' : ''}`} role="status" aria-live="polite">
      {starting ? 'Abriendo la cámara…' : rejected || quality.message}
    </p>
    <div className="capture-top">
      <button type="button" className="capture-icon" data-vibration="close" aria-label="Cerrar cámara" onClick={onClose}><Icon name="close" size={26} /></button>
      <span>Encuadrá el ticket completo</span>
      {torch.available
        ? <button type="button" className={`capture-icon${torch.on ? ' on' : ''}`} aria-pressed={torch.on} aria-label="Linterna" onClick={onToggleTorch}><Icon name="flash-outline" size={22} /></button>
        : <span className="capture-icon-spacer" />}
    </div>
    <div className="capture-bottom">
      <button type="button" className="capture-side" data-vibration="open" onClick={onGallery}><Icon name="images-outline" size={22} /><span>Galería</span></button>
      <button type="button" className="shutter" data-vibration="none" disabled={!quality.ok} aria-label={quality.ok ? 'Tomar foto' : 'Tomar foto (esperá a que el encuadre esté listo)'} onClick={onShutter}>
        <svg className="shutter-ring" viewBox="0 0 78 78" aria-hidden="true"><circle cx="39" cy="39" r="36" pathLength="100" style={{ strokeDashoffset: 100 - hold * 100 }} /></svg><span />
      </button>
      <span className="capture-side capture-tip">{quality.ok ? 'Disparo automático' : 'Se dispara solo'}</span>
    </div>
    {showHelp && !quality.ok && <button type="button" className="capture-help" onClick={onClose}>¿No sale? Cargá los datos a mano</button>}
    {flash && <span className="capture-flash" aria-hidden="true" />}
  </>;
}
