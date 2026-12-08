// [CAPA VISTA (pantalla) — solo dibuja; la lógica está en hooks/servicios.]
import useVibration from '../../hooks/useVibration.js';
import Icon from '../../components/Icon.jsx';

// Visor a pantalla completa del comprobante (<dialog> nativo). Se abre con viewerRef.current.showModal().
export default function ReceiptViewer({ viewerRef, src, alt, failed, onError }) {
  const { play } = useVibration();
  const closeOnBackdrop = (event) => { if (event.target === event.currentTarget) { play('close'); event.currentTarget.close(); } };
  // React reenvía el cancel del visor al sheet y su onCancel lo cerraría: se corta acá, así Escape solo cierra el visor.
  return <dialog ref={viewerRef} className="receipt-viewer" aria-label="Comprobante completo" onCancel={(event) => event.stopPropagation()} onClick={closeOnBackdrop}>
    <button type="button" className="icon-button receipt-close" data-vibration="close" aria-label="Cerrar comprobante" onClick={() => viewerRef.current.close()}><Icon name="close" size={22} /></button>
    {failed ? <p className="receipt-fallback" role="status">No se pudo cargar el comprobante.</p> : <img src={src} alt={alt} loading="lazy" onError={onError} />}
  </dialog>;
}
