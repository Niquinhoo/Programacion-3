import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore';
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

  function addExpense(data) {
    if (db) {
      // Sin conexión la promesa no se resuelve hasta sincronizar: no se espera, onSnapshot muestra el gasto al instante.
      addDoc(collection(db, EXPENSES_COLLECTION), {
        title: data.title, amount: data.amount, category: data.category, notes: data.notes ?? null, receiptUrl: data.receiptUrl ?? null, createdAt: serverTimestamp(),
      }).catch((error) => console.error('No se pudo guardar el gasto en Firestore.', error));
      return;
    }
    const now = new Date();
    const expense = { ...data, notes: data.notes ?? null, receiptUrl: data.receiptUrl ?? null, id: `${now.getTime()}-${++sequence.current}`, createdAt: now.toISOString() };
    setExpenses((items) => [expense, ...items]);
  }

  function removeExpense(id) {
    if (db) {
      deleteDoc(doc(db, EXPENSES_COLLECTION, id)).catch((error) => console.error('No se pudo eliminar el gasto en Firestore.', error));
      return;
    }
    setExpenses((items) => items.filter((expense) => expense.id !== id));
  }

  function updateSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  return <ExpensesContext.Provider value={{ expenses, settings, isLoaded, addExpense, removeExpense, updateSetting }}>{children}</ExpensesContext.Provider>;
}

export function useExpenses() {
  const context = useContext(ExpensesContext);
  if (!context) throw new Error('useExpenses requiere ExpensesProvider.');
  return context;
}
