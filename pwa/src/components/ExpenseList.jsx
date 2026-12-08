// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Lista de gastos con sus tres estados: cargando, vacía (empty) o la lista de ExpenseCard.
import ExpenseCard from './ExpenseCard.jsx';

export default function ExpenseList({ isLoaded, items, empty }) {
  if (!isLoaded) return <p className="muted" role="status">Cargando gastos…</p>;
  if (!items.length) return empty;
  return <ul className="expense-list">{items.map((expense) => <ExpenseCard key={expense.id} expense={expense} />)}</ul>;
}
