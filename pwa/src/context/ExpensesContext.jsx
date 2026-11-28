import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import useReceiptQueue from '../hooks/useReceiptQueue.js';
import { db, EXPENSES_COLLECTION, toExpense } from '../services/firebase.js';

// Mismas claves que en React Native.
export const STORAGE_KEYS = { expenses: '@expensetracker/expenses', settings: '@expensetracker/settings' };
const DEFAULT_SETTINGS = { notifications: true, darkMode: false, vibration: true };

const ExpensesContext = createContext(null);

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.warn(`No se pudo leer ${key}.`, error);
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`No se pudo guardar ${key}.`, error);
  }
}

function readLocalExpenses() {
  const stored = readJson(STORAGE_KEYS.expenses, []);
  return Array.isArray(stored) ? stored : [];
}

// Con Firebase configurado, los gastos viven en Firestore (capa 2) y los ajustes en localStorage (capa 1).
// Sin configuración, los gastos siguen en localStorage como en la US 4.
export function ExpensesProvider({ children }) {
  const [expenses, setExpenses] = useState(() => (db ? [] : readLocalExpenses()));
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...readJson(STORAGE_KEYS.settings, {}) }));
  // localStorage es síncrono; Firestore marca isLoaded con el primer snapshot.
  const [isLoaded, setIsLoaded] = useState(!db);
  const sequence = useRef(0);

  useEffect(() => {
    if (!db) return undefined;
    const expensesQuery = query(collection(db, EXPENSES_COLLECTION), orderBy('createdAt', 'desc'));
    return onSnapshot(expensesQuery, { includeMetadataChanges: true }, (snapshot) => {
      setExpenses(snapshot.docs.map(toExpense));
      setIsLoaded(true);
    }, (error) => {
      console.error('No se pudieron leer los gastos de Firestore.', error);
      setIsLoaded(true);
    });
  }, []);

  useEffect(() => { if (!db) writeJson(STORAGE_KEYS.expenses, expenses); }, [expenses]);
  useEffect(() => { writeJson(STORAGE_KEYS.settings, settings); }, [settings]);

  const expensesRef = useRef(expenses);
  useEffect(() => { expensesRef.current = expenses; }, [expenses]);
  const findExpense = (id) => expensesRef.current.find((expense) => expense.id === id);
  const receipts = useReceiptQueue({
    getExpense: findExpense,
    setReceiptUrl: (id, receiptUrl) => updateExpense(id, { receiptUrl }),
    ready: isLoaded,
  });

  // Devuelve el id del gasto. Con Firestore se genera antes de escribir (doc() sin id), así se conoce aunque no
  // haya conexión: hace falta para encolar el comprobante. receiptBlob es la foto que todavía no se subió.
  function addExpense(data, { receiptBlob } = {}) {
    let id;
    if (db) {
      const ref = doc(collection(db, EXPENSES_COLLECTION));
      id = ref.id;
      // Sin conexión la promesa no se resuelve hasta sincronizar: no se espera, onSnapshot muestra el gasto al instante.
      setDoc(ref, {
        title: data.title, amount: data.amount, category: data.category, notes: data.notes ?? null, receiptUrl: data.receiptUrl ?? null, createdAt: serverTimestamp(),
      }).catch((error) => console.error('No se pudo guardar el gasto en Firestore.', error));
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
    if (db) {
      return updateDoc(doc(db, EXPENSES_COLLECTION, id), changes).catch((error) => console.error('No se pudo actualizar el gasto en Firestore.', error));
    }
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
      deleteDoc(doc(db, EXPENSES_COLLECTION, id)).then(receipts.flush).catch((error) => console.error('No se pudo eliminar el gasto en Firestore.', error));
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

  function updateSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  return <ExpensesContext.Provider value={{ expenses, settings, isLoaded, pendingReceipts: receipts.pending, addExpense, removeExpense, changeReceipt, removeReceipt, retryReceipts, updateSetting }}>{children}</ExpensesContext.Provider>;
}

export function useExpenses() {
  const context = useContext(ExpensesContext);
  if (!context) throw new Error('useExpenses requiere ExpensesProvider.');
  return context;
}
