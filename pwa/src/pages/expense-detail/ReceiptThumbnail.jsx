// [CAPA VISTA (pantalla) — solo dibuja; la lógica está en hooks/servicios.]
import { getReceiptThumbnail } from '../../services/cloudinary.js';

// Miniatura del comprobante en el detalle. Prioridad: foto pendiente de subir (cola offline) →
// miniatura de Cloudinary → aviso si no cargó → «sin comprobante».
export default function ReceiptThumbnail({ expense, pending, failed, onOpen, onError }) {
  if (pending) return <button type="button" className="receipt-thumb" data-vibration="open" aria-label="Ver comprobante completo" onClick={onOpen}><img src={pending.previewUrl} alt={`Comprobante de ${expense.title}, pendiente de subir`} /></button>;
  if (!expense.receiptUrl) return <p className="muted">Este gasto no tiene comprobante.</p>;
  if (failed) return <p className="receipt-fallback" role="status">No se pudo cargar el comprobante. Revisá la conexión y volvé a abrir el gasto.</p>;
  return <button type="button" className="receipt-thumb" data-vibration="open" aria-label="Ver comprobante completo" onClick={onOpen}><img src={getReceiptThumbnail(expense.receiptUrl, 800)} alt={`Comprobante de ${expense.title}`} onError={onError} /></button>;
}
