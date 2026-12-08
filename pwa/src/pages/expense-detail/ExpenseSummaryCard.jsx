// [CAPA VISTA (pantalla) — solo dibuja; la lógica está en hooks/servicios.]
import { formatAmount, formatDate } from '../../utils/expense.js';
import CategoryBadge from '../../components/CategoryBadge.jsx';

// Permite cortar montos largos solo después de los separadores de miles.
const breakableAmount = (text) => text.split('.').flatMap((part, index, parts) => index < parts.length - 1 ? [`${part}.`, <wbr key={index} />] : [part]);

// Monto, categoría, fecha y notas de un gasto.
export default function ExpenseSummaryCard({ expense }) {
  return <article className="detail-card">
    <span className="field-label">MONTO</span>
    <strong className="detail-amount">{breakableAmount(formatAmount(expense.amount))}</strong>
    <hr />
    <div className="detail-row"><span className="field-label">CATEGORÍA</span><CategoryBadge category={expense.category} /></div>
    <div className="detail-row"><span className="field-label">FECHA</span><time dateTime={expense.createdAt}>{formatDate(expense.createdAt)}</time></div>
    {expense.notes && <div className="detail-notes"><span className="field-label">NOTAS</span><p>{expense.notes}</p></div>}
  </article>;
}
