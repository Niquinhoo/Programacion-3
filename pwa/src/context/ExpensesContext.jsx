// [CAPA ESTADO GLOBAL (Context) — fuente única de los gastos para todas las pantallas.]
// Junta tres piezas y expone las acciones que usan las pantallas:
// - useExpenseSource: la lista (Firestore o localStorage) e isLoaded.
// - useSettingsStore: los ajustes en localStorage.
// - useReceiptQueue: cola de subidas/borrados de comprobantes en Cloudinary, que sobrevive sin conexión.
import { createContext, useContext, useEffect, useRef } from 'react';
import useReceiptQueue from '../hooks/useReceiptQueue.js';
import { db } from '../services/firebase.js';
import { createExpense, deleteExpenseDoc, updateExpenseDoc } from '../services/expensesStore.js';
import useExpenseSource from './useExpenseSource.js';
import useSettingsStore from './useSettingsStore.js';

export { STORAGE_KEYS } from './storageKeys.js';

const ExpensesContext = createContext(null);

export function ExpensesProvider({ children }) {
  const { expenses, setExpenses, isLoaded } = useExpenseSource();
  const { settings, updateSetting } = useSettingsStore();
  const sequence = useRef(0);

  const expensesRef = useRef(expenses);
  useEffect(() => { expensesRef.current = expenses; }, [expenses]);
  const findExpense = (id) => expensesRef.current.find((expense) => expense.id === id);
  const receipts = useReceiptQueue({
    getExpense: findExpense,
    setReceiptUrl: (id, receiptUrl) => updateExpense(id, { receiptUrl }),
    ready: isLoaded,
  });

  // Devuelve el id del gasto (hace falta para encolar el comprobante). receiptBlob es la foto que todavía no se subió.
  function addExpense(data, { receiptBlob } = {}) {
    let id;
    if (db) {
      // Sin conexión la escritura no se resuelve hasta sincronizar: no se espera, onSnapshot muestra el gasto al instante.
      id = createExpense(data);
    } else {
      const now = new Date();
      id = `${now.getTime()}-${++sequence.current}`;
      const expense = { ...data, notes: data.notes ?? null, receiptUrl: data.receiptUrl ?? null, id, createdAt: now.toISOString() };
      setExpenses((items) => [expense, ...items]);
    }
    if (receiptBlob) receipts.queueUpload(id, receiptBlob);
    return id;
  }

  // Solo se edita receiptUrl (Bonus 4). Devuelve una promesa que se resuelve cuando Firestore confirma.
  function updateExpense(id, changes) {
    if (db) return updateExpenseDoc(id, changes);
    setExpenses((items) => items.map((expense) => (expense.id === id ? { ...expense, ...changes } : expense)));
    return Promise.resolve();
  }

  // Al eliminar el gasto también se borra su comprobante de Cloudinary (lo firma el Worker). La tarea queda en la
  // cola: si no hay conexión, o Firestore todavía no confirmó la baja, se reintenta más tarde.
  function removeExpense(id) {
    const receiptUrl = findExpense(id)?.receiptUrl;
    receipts.cancelUploads(id);
    if (receiptUrl) receipts.queueDelete(receiptUrl);
    if (db) {
      deleteExpenseDoc(id).then(receipts.flush).catch((error) => console.error('No se pudo eliminar el gasto en Firestore.', error));
      return;
    }
    setExpenses((items) => items.filter((expense) => expense.id !== id));
  }

  // Cambiar el comprobante desde el detalle: la foto nueva entra en la cola; al subirse reemplaza a la anterior,
  // que se borra de Cloudinary.
  function changeReceipt(id, blob) {
    receipts.queueUpload(id, blob);
  }

  function removeReceipt(id) {
    const receiptUrl = findExpense(id)?.receiptUrl;
    receipts.cancelUploads(id);
    if (!receiptUrl) return;
    receipts.queueDelete(receiptUrl);
    updateExpense(id, { receiptUrl: null }).then(receipts.flush);
  }

  function retryReceipts() {
    receipts.flush();
  }

  return <ExpensesContext.Provider value={{ expenses, settings, isLoaded, pendingReceipts: receipts.pending, addExpense, removeExpense, changeReceipt, removeReceipt, retryReceipts, updateSetting }}>{children}</ExpensesContext.Provider>;
}

export function useExpenses() {
  const context = useContext(ExpensesContext);
  if (!context) throw new Error('useExpenses requiere ExpensesProvider.');
  return context;
}
