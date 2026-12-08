// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Chips de período (Todos, Hoy, Semana, Mes), botón Categorías y, si está abierto, los chips de categoría.
// Recibe el objeto de useExpenseFilters.
import { categories } from '../data/categories.js';
import Icon from './Icon.jsx';

const periods = ['Todos', 'Hoy', 'Semana', 'Mes'];

export default function ExpenseFilters({ filters }) {
  const { period, setPeriod, category, setCategory, showCategories, toggleCategories } = filters;
  return <>
    <div className="filters" data-vibration="select" role="group" aria-label="Filtrar gastos">{periods.map((item) => <button key={item} className={`chip period-chip${period === item ? ' selected' : ''}`} aria-pressed={period === item} onClick={() => setPeriod(item)}>{item}</button>)}
      <button className={`chip category-chip${category ? ' selected' : ''}`} aria-label="Filtrar por categoría" aria-expanded={showCategories} aria-pressed={Boolean(category)} onClick={toggleCategories}><Icon name="options-outline" size={17} /><span className="category-chip-label">Categorías</span></button>
    </div>
    {showCategories && <div className="category-options" data-vibration="select" role="group" aria-label="Categorías">{['', ...categories].map((item) => <button key={item} className={`chip${category === item ? ' selected' : ''}`} aria-pressed={category === item} onClick={() => setCategory(item)}>{item || 'Todas'}</button>)}</div>}
  </>;
}
