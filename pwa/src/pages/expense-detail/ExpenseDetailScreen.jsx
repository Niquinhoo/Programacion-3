// [CAPA VISTA (pantalla) — solo dibuja; la lógica está en hooks/servicios.]
// Detalle de un gasto: resumen, comprobante (ver, cambiar, quitar) y borrar.
import { useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import ExpenseSheet from '../../components/ExpenseSheet.jsx';
import ExpenseSummaryCard from './ExpenseSummaryCard.jsx';
import Icon from '../../components/Icon.jsx';
import ReceiptEditActions from './ReceiptEditActions.jsx';
import ReceiptThumbnail from './ReceiptThumbnail.jsx';
import ReceiptViewer from './ReceiptViewer.jsx';
import { useExpenses } from '../../context/ExpensesContext.jsx';
import useReceiptPhoto from './useReceiptPhoto.js';
import { ReceiptPicker, useReceiptPicker } from '../../components/receipt-picker/index.js';
import useVibration from '../../hooks/useVibration.js';
import { getReceiptThumbnail, isCloudinaryConfigured } from '../../services/cloudinary.js';
import '../../styles/receipt-scanner.css';

export default function ExpenseDetailScreen() {
  const { id } = useParams();
  const { expenses, isLoaded, removeExpense, pendingReceipts, changeReceipt, removeReceipt, retryReceipts } = useExpenses();
  const { play } = useVibration();
  const location = useLocation();
  const navigate = useNavigate();
  const viewer = useRef(null);
  const [failedReceipt, setFailedReceipt] = useState(null);
  const [choosing, setChoosing] = useState(false);
  const expense = expenses.find((item) => item.id === id);
  const pending = expense ? pendingReceipts[expense.id] : null;
  const hasReceipt = Boolean(expense?.receiptUrl || pending);
  // Si la imagen no carga (sin conexión, por ejemplo), se muestra un aviso en su lugar.
  const receiptFailed = !pending && Boolean(expense?.receiptUrl) && failedReceipt === expense.receiptUrl;
  const markFailed = () => { if (!pending) setFailedReceipt(expense.receiptUrl); };
  // La foto nueva entra en la cola del Context: se ve al instante y se sube cuando hay conexión.
  const photo = useReceiptPhoto({ onPhoto: (blob) => { changeReceipt(id, blob); play('saved'); } });
  const picker = useReceiptPicker({
    onFile: (file) => { setChoosing(false); photo.fromFile(file); },
    onCanvas: photo.fromCanvas,
  });

  function confirmReceiptRemoval() {
    if (!window.confirm('¿Querés quitar el comprobante? La imagen también se borra de Cloudinary.')) return;
    removeReceipt(id);
    play('removed');
  }

  // Vuelve con navigate(-1) a la pantalla de fondo; si se abrió el enlace directo (sin historial), va a la lista.
  function goBack(toBackground) {
    if (toBackground && window.history.state?.idx > 0) navigate(-1);
    else navigate('/expenses', { replace: true });
  }
  const back = () => goBack(Boolean(location.state?.backgroundPath));

  function confirmRemoval() {
    if (!window.confirm(expense?.receiptUrl ? '¿Querés eliminar este gasto? Su comprobante también se borra de Cloudinary.' : '¿Querés eliminar este gasto?')) return;
    removeExpense(id);
    play('removed');
    goBack(location.state?.backgroundPath === '/expenses');
  }

  if (!isLoaded) return <ExpenseSheet key={id} title="Detalle del gasto" onClose={back}><p className="muted" role="status">Cargando gastos…</p></ExpenseSheet>;
  if (!expense) return <ExpenseSheet key={id} title="Detalle del gasto" onClose={back}><section className="empty-state"><h3>No se encontró el gasto</h3><p>Volvé a la lista para elegir otro movimiento.</p></section></ExpenseSheet>;

  return <ExpenseSheet key={id} title="Detalle del gasto" onClose={back}>
    <h3 className="sheet-title">{expense.title}</h3>
    <ExpenseSummaryCard expense={expense} />
    <section className="detail-card" aria-label="Comprobante">
      <span className="field-label">COMPROBANTE</span>
      <ReceiptThumbnail expense={expense} pending={pending} failed={receiptFailed} onOpen={() => viewer.current.showModal()} onError={markFailed} />
      {pending && <div className={`receipt-pending${pending.error ? ' has-error' : ''}`} role="status">
        <p>{pending.error ? `No se pudo subir el comprobante. ${pending.error}` : 'Comprobante pendiente de subir: se sube solo cuando hay conexión.'}</p>
        <button type="button" className="text-button" onClick={retryReceipts}><Icon name="refresh" size={16} /> Reintentar ahora</button>
      </div>}
      {photo.status !== 'idle' && <p className={photo.status === 'failed' ? 'form-message' : 'muted'} role="status">{photo.message}</p>}
      {isCloudinaryConfigured && <ReceiptEditActions
        hasReceipt={hasReceipt}
        choosing={choosing}
        processing={photo.status === 'processing'}
        onChoose={() => setChoosing(true)}
        onCancel={() => setChoosing(false)}
        onScan={() => { setChoosing(false); picker.openCamera(); }}
        onGallery={picker.openGallery}
        onRemove={confirmReceiptRemoval}
      />}
      <ReceiptPicker picker={picker} />
      {hasReceipt && <ReceiptViewer
        viewerRef={viewer}
        src={pending?.previewUrl ?? getReceiptThumbnail(expense.receiptUrl, 1200)}
        alt={`Comprobante de ${expense.title}`}
        failed={receiptFailed}
        onError={markFailed}
      />}
    </section>
    <button type="button" className="button delete-expense" data-vibration="warning" onClick={confirmRemoval}>Eliminar gasto</button>
  </ExpenseSheet>;
}
