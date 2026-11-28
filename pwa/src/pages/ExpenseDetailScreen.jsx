import { useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import CategoryBadge from '../components/CategoryBadge.jsx';
import ExpenseSheet from '../components/ExpenseSheet.jsx';
import Icon from '../components/Icon.jsx';
import ReceiptCapture from '../components/ReceiptCapture.jsx';
import { useExpenses } from '../context/ExpensesContext.jsx';
import useReceiptPhoto from '../hooks/useReceiptPhoto.js';
import useVibration from '../hooks/useVibration.js';
import { getReceiptThumbnail, isCloudinaryConfigured } from '../services/cloudinary.js';
import { formatAmount, formatDate } from '../utils/expense.js';
import '../styles/receipt-scanner.css';

// Permite cortar montos largos solo después de los separadores de miles.
const breakableAmount = (text) => text.split('.').flatMap((part, index, parts) => index < parts.length - 1 ? [`${part}.`, <wbr key={index} />] : [part]);

export default function ExpenseDetailScreen() {
  const { id } = useParams();
  const { expenses, isLoaded, removeExpense, pendingReceipts, changeReceipt, removeReceipt, retryReceipts } = useExpenses();
  const { play } = useVibration();
  const location = useLocation();
  const navigate = useNavigate();
  const viewer = useRef(null);
  const [failedReceipt, setFailedReceipt] = useState(null);
  const [choosing, setChoosing] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const galleryInput = useRef(null);
  const systemCameraInput = useRef(null);
  const expense = expenses.find((item) => item.id === id);
  const pending = expense ? pendingReceipts[expense.id] : null;
  const hasReceipt = Boolean(expense?.receiptUrl || pending);
  // Si la imagen no carga (sin conexión, por ejemplo), se muestra un aviso en su lugar.
  const receiptFailed = !pending && Boolean(expense?.receiptUrl) && failedReceipt === expense.receiptUrl;
  // La foto nueva entra en la cola del Context: se ve al instante y se sube cuando hay conexión.
  const photo = useReceiptPhoto({ onPhoto: (blob) => { changeReceipt(id, blob); play('saved'); } });

  function pickFile(event) {
    const [file] = event.target.files;
    event.target.value = '';
    setCapturing(false);
    setChoosing(false);
    photo.fromFile(file);
  }

  function confirmReceiptRemoval() {
    if (!window.confirm('¿Querés quitar el comprobante? La imagen también se borra de Cloudinary.')) return;
    removeReceipt(id);
    play('removed');
  }

  function back() {
    if (location.state?.backgroundPath && window.history.state?.idx > 0) navigate(-1);
    else navigate('/expenses', { replace: true });
  }

  function confirmRemoval() {
    if (!window.confirm(expense?.receiptUrl ? '¿Querés eliminar este gasto? Su comprobante también se borra de Cloudinary.' : '¿Querés eliminar este gasto?')) return;
    removeExpense(id);
    play('removed');
    if (location.state?.backgroundPath === '/expenses' && window.history.state?.idx > 0) navigate(-1);
    else navigate('/expenses', { replace: true });
  }

  return <ExpenseSheet key={id} title="Detalle del gasto" onClose={back}>
    {!isLoaded ? <p className="muted" role="status">Cargando gastos…</p> : expense ? <>
      <h3 className="sheet-title">{expense.title}</h3>
      <article className="detail-card"><span className="field-label">MONTO</span><strong className="detail-amount">{breakableAmount(formatAmount(expense.amount))}</strong><hr />
        <div className="detail-row"><span className="field-label">CATEGORÍA</span><CategoryBadge category={expense.category} /></div>
        <div className="detail-row"><span className="field-label">FECHA</span><time dateTime={expense.createdAt}>{formatDate(expense.createdAt)}</time></div>
        {expense.notes && <div className="detail-notes"><span className="field-label">NOTAS</span><p>{expense.notes}</p></div>}
      </article>
      <section className="detail-card" aria-label="Comprobante">
        <span className="field-label">COMPROBANTE</span>
        {pending ? <button type="button" className="receipt-thumb" data-vibration="open" aria-label="Ver comprobante completo" onClick={() => viewer.current.showModal()}><img src={pending.previewUrl} alt={`Comprobante de ${expense.title}, pendiente de subir`} /></button>
          : expense.receiptUrl ? (receiptFailed ? <p className="receipt-fallback" role="status">No se pudo cargar el comprobante. Revisá la conexión y volvé a abrir el gasto.</p>
            : <button type="button" className="receipt-thumb" data-vibration="open" aria-label="Ver comprobante completo" onClick={() => viewer.current.showModal()}><img src={getReceiptThumbnail(expense.receiptUrl, 800)} alt={`Comprobante de ${expense.title}`} onError={() => setFailedReceipt(expense.receiptUrl)} /></button>)
          : <p className="muted">Este gasto no tiene comprobante.</p>}
        {pending && <div className={`receipt-pending${pending.error ? ' has-error' : ''}`} role="status">
          <p>{pending.error ? `No se pudo subir el comprobante. ${pending.error}` : 'Comprobante pendiente de subir: se sube solo cuando hay conexión.'}</p>
          <button type="button" className="text-button" onClick={retryReceipts}><Icon name="refresh" size={16} /> Reintentar ahora</button>
        </div>}
        {photo.status !== 'idle' && <p className={photo.status === 'failed' ? 'form-message' : 'muted'} role="status">{photo.message}</p>}
        {isCloudinaryConfigured && (choosing
          ? <div className="receipt-actions">
            <button type="button" className="button receipt-scan" data-vibration="open" onClick={() => { setChoosing(false); setCapturing(true); }}><Icon name="scan-outline" size={22} /><span>Escanear</span></button>
            <button type="button" className="button receipt-gallery" data-vibration="open" onClick={() => galleryInput.current.click()}><Icon name="images-outline" size={22} /><span>Galería</span></button>
            <button type="button" className="text-button" data-vibration="close" onClick={() => setChoosing(false)}>Cancelar</button>
          </div>
          : <div className="receipt-edit-actions">
            <button type="button" className="text-button" disabled={photo.status === 'processing'} onClick={() => setChoosing(true)}><Icon name="camera-outline" size={16} /> {hasReceipt ? 'Cambiar comprobante' : 'Agregar comprobante'}</button>
            {hasReceipt && <button type="button" className="text-button danger" data-vibration="warning" onClick={confirmReceiptRemoval}><Icon name="trash-outline" size={16} /> Quitar comprobante</button>}
          </div>)}
        <input ref={galleryInput} type="file" accept="image/*" hidden onChange={pickFile} />
        <input ref={systemCameraInput} type="file" accept="image/*" capture="environment" hidden onChange={pickFile} />
        {/* React reenvía el cancel del visor al sheet y su onCancel lo cerraría: se corta acá, así Escape solo cierra el visor. */}
        {hasReceipt && <dialog ref={viewer} className="receipt-viewer" aria-label="Comprobante completo" onCancel={(event) => event.stopPropagation()} onClick={(event) => { if (event.target === event.currentTarget) { play('close'); event.currentTarget.close(); } }}>
          <button type="button" className="icon-button receipt-close" data-vibration="close" aria-label="Cerrar comprobante" onClick={() => viewer.current.close()}><Icon name="close" size={22} /></button>
          {receiptFailed ? <p className="receipt-fallback" role="status">No se pudo cargar el comprobante.</p> : <img src={pending?.previewUrl ?? getReceiptThumbnail(expense.receiptUrl, 1200)} alt={`Comprobante de ${expense.title}`} loading="lazy" onError={() => { if (!pending) setFailedReceipt(expense.receiptUrl); }} />}
        </dialog>}
      </section>
      {capturing && <ReceiptCapture
        onClose={() => setCapturing(false)}
        onCapture={(canvas) => { setCapturing(false); photo.fromCanvas(canvas); }}
        onGallery={() => galleryInput.current.click()}
        onSystemCamera={() => systemCameraInput.current.click()}
      />}
      <button type="button" className="button delete-expense" data-vibration="warning" onClick={confirmRemoval}>Eliminar gasto</button>
    </> : <section className="empty-state"><h3>No se encontró el gasto</h3><p>Volvé a la lista para elegir otro movimiento.</p></section>}
  </ExpenseSheet>;
}
