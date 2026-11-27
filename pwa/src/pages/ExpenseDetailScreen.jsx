import { useLocation, useNavigate, useParams } from 'react-router-dom';
import CategoryBadge from '../components/CategoryBadge.jsx';
import ExpenseSheet from '../components/ExpenseSheet.jsx';
import { useExpenses } from '../context/ExpensesContext.jsx';
import useVibration from '../hooks/useVibration.js';
import { formatAmount, formatDate } from '../utils/expense.js';

// Permite cortar montos largos solo después de los separadores de miles.
const breakableAmount = (text) => text.split('.').flatMap((part, index, parts) => index < parts.length - 1 ? [`${part}.`, <wbr key={index} />] : [part]);

export default function ExpenseDetailScreen() {
  const { id } = useParams();
  const { expenses, isLoaded, removeExpense } = useExpenses();
  const { play } = useVibration();
  const location = useLocation();
  const navigate = useNavigate();
  const expense = expenses.find((item) => item.id === id);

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
      <button type="button" className="button delete-expense" data-vibration="warning" onClick={confirmRemoval}>Eliminar gasto</button>
    </> : <section className="empty-state"><h3>No se encontró el gasto</h3><p>Volvé a la lista para elegir otro movimiento.</p></section>}
  </ExpenseSheet>;
}
