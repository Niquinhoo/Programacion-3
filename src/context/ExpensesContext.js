import { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore';
import { db, EXPENSES_COLLECTION, toExpense } from '../services/firebase';

export const STORAGE_KEYS = { expenses: '@expensetracker/expenses', settings: '@expensetracker/settings' };
const DEFAULT_SETTINGS = { notifications: true, darkMode: false };

/** @typedef {{ title: string, amount: number, category: string, notes?: string | null }} ExpenseInput */
/** @typedef {ExpenseInput & { id: string, createdAt: string, pending?: boolean }} Expense */
/** @typedef {typeof DEFAULT_SETTINGS} Settings */

const ExpensesContext = createContext(/** @type {{
  expenses: Expense[], settings: Settings, isLoaded: boolean,
  addExpense: (data: ExpenseInput) => void, removeExpense: (id: string) => void,
  updateSetting: (key: keyof Settings, value: boolean) => void
}} */ (null));

async function readJson(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.warn(`No se pudo leer ${key}.`, error);
    return fallback;
  }
}

async function writeJson(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`No se pudo guardar ${key}.`, error);
  }
}

// Con Firebase configurado, los gastos viven en Firestore (capa 2) y los ajustes en AsyncStorage (capa 1).
// Sin configuración, los gastos siguen en AsyncStorage como en la US 3.
export function ExpensesProvider({ children }) {
  const [expenses, setExpenses] = useState(/** @type {Expense[]} */ ([]));
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [expensesLoaded, setExpensesLoaded] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const isLoaded = expensesLoaded && settingsLoaded;
  const sequence = useRef(0);

  // Hidratación: AsyncStorage es asíncrono, así que el primer render siempre arranca vacío.
  useEffect(() => {
    let active = true;
    readJson(STORAGE_KEYS.settings, {}).then((stored) => {
      if (!active) return;
      setSettings({ ...DEFAULT_SETTINGS, ...stored });
      setSettingsLoaded(true);
    });
    if (!db) {
      readJson(STORAGE_KEYS.expenses, []).then((stored) => {
        if (!active) return;
        setExpenses(Array.isArray(stored) ? stored : []);
        setExpensesLoaded(true);
      });
    }
    return () => { active = false; };
  }, []);

  // Firestore: el primer snapshot marca los gastos como cargados.
  useEffect(() => {
    if (!db) return undefined;
    const expensesQuery = query(collection(db, EXPENSES_COLLECTION), orderBy('createdAt', 'desc'));
    return onSnapshot(expensesQuery, { includeMetadataChanges: true }, (snapshot) => {
      setExpenses(snapshot.docs.map(toExpense));
      setExpensesLoaded(true);
    }, (error) => {
      console.error('No se pudieron leer los gastos de Firestore.', error);
      setExpensesLoaded(true);
    });
  }, []);

  // Sin el control de la bandera, el primer render guardaría [] y borraría los datos antes de leerlos.
  useEffect(() => {
    if (!db && expensesLoaded) writeJson(STORAGE_KEYS.expenses, expenses);
  }, [expenses, expensesLoaded]);

  useEffect(() => {
    if (settingsLoaded) writeJson(STORAGE_KEYS.settings, settings);
  }, [settings, settingsLoaded]);

  function addExpense(data) {
    if (db) {
      // Sin conexión la promesa no se resuelve hasta sincronizar: no se espera, onSnapshot muestra el gasto al instante.
      addDoc(collection(db, EXPENSES_COLLECTION), {
        title: data.title, amount: data.amount, category: data.category, notes: data.notes ?? null, createdAt: serverTimestamp(),
      }).catch((error) => console.error('No se pudo guardar el gasto en Firestore.', error));
      return;
    }
    const now = new Date();
    const expense = { ...data, notes: data.notes ?? null, id: `${now.getTime()}-${++sequence.current}`, createdAt: now.toISOString() };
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

  return (
    <ExpensesContext.Provider value={{ expenses, settings, isLoaded, addExpense, removeExpense, updateSetting }}>
      {children}
    </ExpensesContext.Provider>
  );
}

export function useExpenses() {
  const context = useContext(ExpensesContext);
  if (!context) throw new Error('useExpenses requiere ExpensesProvider.');
  return context;
}
