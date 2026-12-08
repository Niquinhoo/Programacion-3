// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
import { useEffect, useRef, useState } from 'react';
import { useExpenses } from '../../context/ExpensesContext.jsx';
import { isCloudinaryConfigured, uploadReceipt } from '../../services/cloudinary.js';
import { validateExpense } from '../../utils/expense.js';
import useReduceMotion from '../../hooks/useReduceMotion.js';
import useVibration from '../../hooks/useVibration.js';

// Guardado del alta: valida, sube el comprobante a Cloudinary (o lo deja en la cola offline) y agrega el gasto.
// saveState: idle | uploading | uploadFailed | saved.
export default function useSaveExpense() {
  const { addExpense } = useExpenses();
  const { play } = useVibration();
  const reduced = useReduceMotion();
  const [saveState, setSaveState] = useState('idle');
  const [uploadError, setUploadError] = useState('');
  const [queued, setQueued] = useState(false);
  const [message, setMessage] = useState('');
  const submitting = useRef(false); // Evita doble envío entre el toque y el primer render.
  const upload = useRef(null);
  const closeTimer = useRef(null);

  useEffect(() => () => { upload.current?.abort(); clearTimeout(closeTimer.current); }, []);

  function reject(text) {
    setMessage(text);
    play('error');
    submitting.current = false;
  }

  // receiptBlob: la foto queda en la cola y se sube sola cuando vuelva la conexión (Bonus 4).
  function finish(expense, receiptUrl, close, receiptBlob) {
    addExpense({ ...expense, receiptUrl }, { receiptBlob });
    setQueued(Boolean(receiptBlob));
    play('saved');
    setSaveState('saved');
    closeTimer.current = setTimeout(close, receiptBlob ? (reduced ? 1400 : 1900) : (reduced ? 350 : 950));
  }

  async function save(values, receipt, close, { withReceipt = true, later = false }) {
    const { error, expense } = validateExpense(values);
    if (error) { reject(error); return; }
    setMessage('');
    // Sin Cloudinary la foto solo sirve para leer el ticket: el aviso ya está en la tarjeta del comprobante.
    if (!withReceipt || !receipt || !isCloudinaryConfigured) { finish(expense, null, close); return; }
    // Sin conexión no se intenta: el gasto se guarda ya y el comprobante espera en la cola.
    if (later || navigator.onLine === false) { finish(expense, null, close, receipt.blob); return; }
    setSaveState('uploading');
    setUploadError('');
    upload.current = new AbortController();
    try {
      const url = await uploadReceipt(receipt.blob, { signal: upload.current.signal });
      finish(expense, url, close);
    } catch (uploadFailure) {
      if (upload.current?.signal.aborted) return; // Se cerró el formulario.
      setUploadError(`No se pudo subir el comprobante. ${uploadFailure.message}`);
      setSaveState('uploadFailed');
      play('error');
      submitting.current = false;
    }
  }

  // options: { withReceipt: false } guarda sin foto; { later: true } la manda a la cola.
  function submit({ values, receipt, scanning }, close, options = {}) {
    if (submitting.current) return;
    if (scanning) { reject('Esperá a que termine la lectura del ticket.'); return; }
    submitting.current = true;
    save(values, receipt, close, options);
  }

  function resetUpload() {
    setSaveState('idle');
    setUploadError('');
  }

  return {
    saveState,
    uploadError,
    queued,
    message,
    busy: saveState === 'uploading' || saveState === 'saved',
    submit,
    resetUpload,
    clearMessage: () => setMessage(''),
  };
}
