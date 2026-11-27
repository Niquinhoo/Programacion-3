import { useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import CategoryBadge from '../components/CategoryBadge.jsx';
import ExpenseSheet from '../components/ExpenseSheet.jsx';
import Icon from '../components/Icon.jsx';
import { useExpenses } from '../context/ExpensesContext.jsx';
import useVibration from '../hooks/useVibration.js';
import { getReceiptThumbnail } from '../services/cloudinary.js';
import { formatAmount, formatDate } from '../utils/expense.js';

// Permite cortar montos largos solo después de los separadores de miles.
const breakableAmount = (text) => text.split('.').flatMap((part, index, parts) => index < parts.length - 1 ? [`${part}.`, <wbr key={index} />] : [part]);

export default function ExpenseDetailScreen() {
  const { id } = useParams();
  const { expenses, isLoaded, removeExpense } = useExpenses();
  const { play } = useVibration();
  const location = useLocation();
  const navigate = useNavigate();
  const viewer = useRef(null);
  const [failedReceipt, setFailedReceipt] = useState(null);
  const expense = expenses.find((item) => item.id === id);
  // Si la imagen no carga (sin conexión, por ejemplo), se muestra un aviso en su lugar.
  const receiptFailed = Boolean(expense?.receiptUrl) && failedReceipt === expense.receiptUrl;

  function back() {
    if (location.state?.backgroundPath && window.history.state?.idx > 0) navigate(-1);
    else navigate('/expenses', { replace: true });
  }

  function confirmRemoval() {
    if (!window.confirm('¿Querés eliminar este gasto?')) return;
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
      {expense.receiptUrl && <section className="detail-card">
        <span className="field-label">COMPROBANTE</span>
        {receiptFailed ? <p className="receipt-fallback" role="status">No se pudo cargar el comprobante. Revisá la conexión y volvé a abrir el gasto.</p>
          : <button type="button" className="receipt-thumb" data-vibration="open" aria-label="Ver comprobante completo" onClick={() => viewer.current.showModal()}><img src={getReceiptThumbnail(expense.receiptUrl, 800)} alt={`Comprobante de ${expense.title}`} onError={() => setFailedReceipt(expense.receiptUrl)} /></button>}
        {/* React reenvía el cancel del visor al sheet y su onCancel lo cerraría: se corta acá, así Escape solo cierra el visor. */}
        <dialog ref={viewer} className="receipt-viewer" aria-label="Comprobante completo" onCancel={(event) => event.stopPropagation()} onClick={(event) => { if (event.target === event.currentTarget) { play('close'); event.currentTarget.close(); } }}>
          <button type="button" className="icon-button receipt-close" data-vibration="close" aria-label="Cerrar comprobante" onClick={() => viewer.current.close()}><Icon name="close" size={22} /></button>
          {receiptFailed ? <p className="receipt-fallback" role="status">No se pudo cargar el comprobante.</p> : <img src={expense.receiptUrl} alt={`Comprobante de ${expense.title}`} loading="lazy" onError={() => setFailedReceipt(expense.receiptUrl)} />}
        </dialog>
      </section>}
      <button type="button" className="button delete-expense" data-vibration="warning" onClick={confirmRemoval}>Eliminar gasto</button>
    </> : <section className="empty-state"><h3>No se encontró el gasto</h3><p>Volvé a la lista para elegir otro movimiento.</p></section>}
  </ExpenseSheet>;
}
