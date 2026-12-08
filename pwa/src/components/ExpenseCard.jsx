// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Fila de un gasto en las listas; lleva al detalle. La miniatura/ícono la decide ExpenseMark.
import { Link, useLocation } from 'react-router-dom';
import { useExpenses } from '../context/ExpensesContext.jsx';
import { formatAmount, formatDate } from '../utils/expense.js';
import ExpenseMark from './ExpenseMark.jsx';
import Icon from './Icon.jsx';

export default function ExpenseCard({ expense }) {
  const location = useLocation();
  // Foto en la cola (sin conexión o recién cambiada): se muestra la copia local hasta que se suba.
  const pending = useExpenses().pendingReceipts[expense.id];
  return <li className="expense-item"><Link className="expense-card" data-vibration="open" to={`/expenses/${expense.id}`} state={{ backgroundPath: location.pathname }}>
    <span className="visually-hidden">Ver detalle de </span>
    <ExpenseMark expense={expense} pending={pending} />
    <span className="expense-info"><strong title={expense.title}>{expense.title}</strong><span className="expense-category">{expense.category}</span></span>
    <span className="expense-amount"><strong title={formatAmount(expense.amount)}>{formatAmount(expense.amount)}</strong><time dateTime={expense.createdAt}>{formatDate(expense.createdAt)}</time></span><Icon name="chevron-forward" size={18} className="chevron" />
  </Link></li>;
}
