// [CAPA VISTA (pantalla) — solo dibuja; la lógica está en hooks/servicios.]
// Detalle de un gasto: resumen, comprobante (ver, cambiar, quitar) y borrar. La lógica vive en useExpenseDetail.
import { useRef } from 'react';
import { useParams } from 'react-router-dom';
import ExpenseSheet from '../../components/ExpenseSheet.jsx';
import ExpenseSummaryCard from './ExpenseSummaryCard.jsx';
import ReceiptEditActions from './ReceiptEditActions.jsx';
import ReceiptPendingNotice from './ReceiptPendingNotice.jsx';
import ReceiptThumbnail from './ReceiptThumbnail.jsx';
import ReceiptViewer from './ReceiptViewer.jsx';
import useExpenseDetail from './useExpenseDetail.js';
import { ReceiptPicker } from '../../components/receipt-picker/index.js';
import { getReceiptThumbnail, isCloudinaryConfigured } from '../../services/cloudinary.js';
import '../../styles/receipt-scanner.css';

export default function ExpenseDetailScreen() {
  const { id } = useParams();
  const viewer = useRef(null);
  const detail = useExpenseDetail(id);
  const { expense, pending, photo } = detail;

  if (!detail.isLoaded) return <ExpenseSheet key={id} title="Detalle del gasto" onClose={detail.back}><p className="muted" role="status">Cargando gastos…</p></ExpenseSheet>;
  if (!expense) return <ExpenseSheet key={id} title="Detalle del gasto" onClose={detail.back}><section className="empty-state"><h3>No se encontró el gasto</h3><p>Volvé a la lista para elegir otro movimiento.</p></section></ExpenseSheet>;

  return <ExpenseSheet key={id} title="Detalle del gasto" onClose={detail.back}>
    <h3 className="sheet-title">{expense.title}</h3>
    <ExpenseSummaryCard expense={expense} />
    <section className="detail-card" aria-label="Comprobante">
      <span className="field-label">COMPROBANTE</span>
      <ReceiptThumbnail expense={expense} pending={pending} failed={detail.receiptFailed} onOpen={() => viewer.current.showModal()} onError={detail.markFailed} />
      {pending && <ReceiptPendingNotice pending={pending} onRetry={detail.retryReceipts} />}
      {photo.status !== 'idle' && <p className={photo.status === 'failed' ? 'form-message' : 'muted'} role="status">{photo.message}</p>}
      {isCloudinaryConfigured && <ReceiptEditActions
        hasReceipt={detail.hasReceipt}
        choosing={detail.choosing}
        processing={photo.status === 'processing'}
        onChoose={detail.choose}
        onCancel={detail.cancelChoose}
        onScan={detail.scan}
        onGallery={detail.picker.openGallery}
        onRemove={detail.confirmReceiptRemoval}
      />}
      <ReceiptPicker picker={detail.picker} />
      {detail.hasReceipt && <ReceiptViewer
        viewerRef={viewer}
        src={pending?.previewUrl ?? getReceiptThumbnail(expense.receiptUrl, 1200)}
        alt={`Comprobante de ${expense.title}`}
        failed={detail.receiptFailed}
        onError={detail.markFailed}
      />}
    </section>
    <button type="button" className="button delete-expense" data-vibration="warning" onClick={detail.confirmRemoval}>Eliminar gasto</button>
  </ExpenseSheet>;
}
