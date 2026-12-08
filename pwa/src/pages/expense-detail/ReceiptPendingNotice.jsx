// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Aviso de comprobante en la cola: pendiente de subir o con error, y botón para reintentar ya.
import Icon from '../../components/Icon.jsx';

export default function ReceiptPendingNotice({ pending, onRetry }) {
  return <div className={`receipt-pending${pending.error ? ' has-error' : ''}`} role="status">
    <p>{pending.error ? `No se pudo subir el comprobante. ${pending.error}` : 'Comprobante pendiente de subir: se sube solo cuando hay conexión.'}</p>
    <button type="button" className="text-button" onClick={onRetry}><Icon name="refresh" size={16} /> Reintentar ahora</button>
  </div>;
}
