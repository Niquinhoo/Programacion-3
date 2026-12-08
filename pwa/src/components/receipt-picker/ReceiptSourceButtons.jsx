// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import Icon from '../Icon.jsx';

// Botones «Escanear» y «Galería». `children` agrega acciones al final (por ejemplo, Cancelar).
export default function ReceiptSourceButtons({ scanLabel, onScan, onGallery, children }) {
  return <div className="receipt-actions">
    <button type="button" className="button receipt-scan" data-vibration="open" onClick={onScan}><Icon name="scan-outline" size={22} /><span>{scanLabel}</span></button>
    <button type="button" className="button receipt-gallery" data-vibration="open" onClick={onGallery}><Icon name="images-outline" size={22} /><span>Galería</span></button>
    {children}
  </div>;
}
