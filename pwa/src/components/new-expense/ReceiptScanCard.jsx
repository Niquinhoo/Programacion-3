// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import { isCloudinaryConfigured } from '../../services/cloudinary.js';
import Icon from '../Icon.jsx';
import StatusBurst from '../StatusBurst.jsx';

const formatKb = (bytes) => `${Math.round(bytes / 1024)} KB`;
const BURST_BY_STATUS = { reading: 'loading', ok: 'success', review: 'review', failed: 'error' };

// Tarjeta del comprobante en el alta: vista previa, estado de la lectura, peso antes y después de optimizar.
// `receipt` y `scan` vienen de useReceiptScanner.
export default function ReceiptScanCard({ receipt, scan, busy, onRetake, onRemove }) {
  const burstKind = BURST_BY_STATUS[scan.status];
  const reading = scan.status === 'reading';
  return <div className={`receipt-card scan-${scan.status}`}>
    {receipt && <img className="receipt-preview" src={receipt.previewUrl} alt="Vista previa del comprobante" />}
    <div className="receipt-status">
      <div className="receipt-status-row">
        {burstKind && <StatusBurst key={scan.status} kind={burstKind} size={40} />}
        <p role="status" aria-live="polite">{scan.message}</p>
      </div>
      {reading && <progress className="receipt-progress" max="1" value={scan.progress || undefined} aria-label="Progreso de lectura" />}
      {receipt && !reading && <small className="receipt-weight">{formatKb(receipt.originalBytes)} → {formatKb(receipt.optimizedBytes)}</small>}
      {receipt && !isCloudinaryConfigured && <small className="receipt-note">La subida de comprobantes no está configurada: la foto solo se usa para leer el ticket y no se guarda.</small>}
      {!reading && <div className="receipt-card-actions">
        <button type="button" className="text-button" data-vibration="open" disabled={busy} onClick={onRetake}><Icon name="refresh" size={16} /> Volver a tomar</button>
        {receipt && <button type="button" className="text-button danger" disabled={busy} onClick={onRemove}><Icon name="trash-outline" size={16} /> Quitar</button>}
      </div>}
    </div>
  </div>;
}
