// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import Icon from '../Icon.jsx';
import StatusBurst from '../StatusBurst.jsx';

// Falló la subida del comprobante: el gasto todavía no se guardó y se ofrecen tres salidas.
export default function UploadErrorPanel({ error, onRetry, onLater, onWithoutReceipt }) {
  return <div className="upload-error" role="alert">
    <StatusBurst kind="error" size={36} />
    <p>{error}</p>
    <div className="upload-error-actions">
      <button type="button" className="button button-small" onClick={onRetry}><Icon name="refresh" size={18} />Reintentar</button>
      <button type="button" className="button button-small button-quiet" onClick={onLater}>Subir más tarde</button>
      <button type="button" className="button button-small button-quiet" onClick={onWithoutReceipt}>Guardar sin comprobante</button>
    </div>
  </div>;
}
