// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Estado del buscador y los filtros de la pestaña Gastos, y la lista filtrada (utils/expense.filterExpenses).
import { useMemo, useState } from 'react';
import { filterExpenses } from '../utils/expense.js';

export default function useExpenseFilters(expenses) {
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState('Todos');
  const [category, setCategory] = useState('');
  const [showCategories, setShowCategories] = useState(false);
  const visible = useMemo(() => filterExpenses(expenses, { query, period, category }), [expenses, query, period, category]);
  return {
    query, setQuery, period, setPeriod, category, setCategory, visible,
    showCategories, toggleCategories: () => setShowCategories(!showCategories),
  };
}
