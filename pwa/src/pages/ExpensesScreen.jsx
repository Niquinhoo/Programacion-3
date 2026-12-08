// [CAPA VISTA (pantalla) — solo dibuja; la lógica está en hooks/servicios.]
// Pestaña Gastos: buscador y filtros por período/categoría (estado en useExpenseFilters).
import ExpenseFilters from '../components/ExpenseFilters.jsx';
import ExpenseList from '../components/ExpenseList.jsx';
import SearchField from '../components/SearchField.jsx';
import { useExpenses } from '../context/ExpensesContext.jsx';
import useExpenseFilters from '../hooks/useExpenseFilters.js';

export default function ExpensesScreen({ active }) {
  const { expenses, isLoaded } = useExpenses();
  const filters = useExpenseFilters(expenses);
  return <div className="screen-scroll" hidden={!active}><div className="listing-page">
    <SearchField value={filters.query} onChange={filters.setQuery} />
    <ExpenseFilters filters={filters} />
    <ExpenseList isLoaded={isLoaded} items={filters.visible} empty={<section className="empty-state"><h2>Sin movimientos</h2><p>{expenses.length ? 'Probá otra búsqueda o cambiá los filtros.' : 'Todavía no registraste gastos.'}</p></section>} />
  </div></div>;
}
