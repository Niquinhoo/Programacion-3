// [CAPA VISTA (pantalla) — solo dibuja; la lógica está en hooks/servicios.]
import Icon from '../../components/Icon.jsx';
import { ReceiptSourceButtons } from '../../components/receipt-picker/index.js';

// Acciones del comprobante en el detalle: primero «Cambiar/Agregar» y «Quitar»; al elegir, las fuentes de la foto.
export default function ReceiptEditActions({ hasReceipt, choosing, processing, onChoose, onCancel, onScan, onGallery, onRemove }) {
  if (choosing) {
    return <ReceiptSourceButtons scanLabel="Escanear" onScan={onScan} onGallery={onGallery}>
      <button type="button" className="text-button" data-vibration="close" onClick={onCancel}>Cancelar</button>
    </ReceiptSourceButtons>;
  }
  return <div className="receipt-edit-actions">
    <button type="button" className="text-button" disabled={processing} onClick={onChoose}><Icon name="camera-outline" size={16} /> {hasReceipt ? 'Cambiar comprobante' : 'Agregar comprobante'}</button>
    {hasReceipt && <button type="button" className="text-button danger" data-vibration="warning" onClick={onRemove}><Icon name="trash-outline" size={16} /> Quitar comprobante</button>}
  </div>;
}
