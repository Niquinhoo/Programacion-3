// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
import { useState } from 'react';
import { categories } from '../../data/categories.js';
import { doubtfulFields } from './scanMessages.js';

// Estado del formulario de alta: los cuatro campos y dos marcas por campo.
// - filled: lo completó la lectura del ticket (se resalta).
// - doubtful: la lectura dudó (se pide revisar); la marca se va cuando la persona edita el campo.
export default function useExpenseDraft() {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [notes, setNotes] = useState('');
  const [filled, setFilled] = useState(new Set());
  const [doubtful, setDoubtful] = useState(new Set());

  const edit = (field, setter) => (event) => {
    setter(event.target.value);
    setDoubtful((current) => { if (!current.has(field)) return current; const next = new Set(current); next.delete(field); return next; });
  };

  // Completa los campos con la propuesta de la lectura (utils/receipt/index.js).
  function applyScan(result) {
    const changed = new Set();
    if (result.title) { setName(result.title); changed.add('name'); }
    if (result.amountText) { setAmount(result.amountText); changed.add('amount'); }
    if (result.category) { setCategory(result.category); changed.add('category'); }
    if (result.date) { setNotes((current) => current || `Ticket del ${result.date}`); changed.add('notes'); }
    setFilled(changed);
    setDoubtful(doubtfulFields(result.reasons));
  }

  function clearMarks() {
    setFilled(new Set());
    setDoubtful(new Set());
  }

  return {
    values: { name, amount, category, notes },
    editName: edit('name', setName),
    editAmount: edit('amount', setAmount),
    setCategory,
    setNotes,
    applyScan,
    clearMarks,
    isDoubtful: (field) => doubtful.has(field),
    fieldClass: (field) => `field${filled.has(field) ? ' autofilled' : ''}${doubtful.has(field) ? ' doubtful' : ''}`,
  };
}
