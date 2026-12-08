// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Estado y acciones del detalle: busca el gasto, sigue su comprobante (pendiente, fallido), cambia o quita
// la foto, borra el gasto y vuelve a la pantalla de fondo.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useExpenses } from '../../context/ExpensesContext.jsx';
import { useReceiptPicker } from '../../components/receipt-picker/index.js';
import useVibration from '../../hooks/useVibration.js';
import useReceiptPhoto from './useReceiptPhoto.js';

export default function useExpenseDetail(id) {
  const { expenses, isLoaded, removeExpense, pendingReceipts, changeReceipt, removeReceipt, retryReceipts } = useExpenses();
  const { play } = useVibration();
  const location = useLocation();
  const navigate = useNavigate();
  const [failedReceipt, setFailedReceipt] = useState(null);
  const [choosing, setChoosing] = useState(false);
  const expense = expenses.find((item) => item.id === id);
  const pending = expense ? pendingReceipts[expense.id] : null;
  const hasReceipt = Boolean(expense?.receiptUrl || pending);
  // Si la imagen no carga (sin conexión, por ejemplo), se muestra un aviso en su lugar.
  const receiptFailed = !pending && Boolean(expense?.receiptUrl) && failedReceipt === expense.receiptUrl;
  const markFailed = () => { if (!pending) setFailedReceipt(expense.receiptUrl); };
  // La foto nueva entra en la cola del Context: se ve al instante y se sube cuando hay conexión.
  const photo = useReceiptPhoto({ onPhoto: (blob) => { changeReceipt(id, blob); play('saved'); } });
  const picker = useReceiptPicker({
    onFile: (file) => { setChoosing(false); photo.fromFile(file); },
    onCanvas: photo.fromCanvas,
  });

  function confirmReceiptRemoval() {
    if (!window.confirm('¿Querés quitar el comprobante? La imagen también se borra de Cloudinary.')) return;
    removeReceipt(id);
    play('removed');
  }

  // Vuelve con navigate(-1) a la pantalla de fondo; si se abrió el enlace directo (sin historial), va a la lista.
  function goBack(toBackground) {
    if (toBackground && window.history.state?.idx > 0) navigate(-1);
    else navigate('/expenses', { replace: true });
  }
  const back = () => goBack(Boolean(location.state?.backgroundPath));

  function confirmRemoval() {
    if (!window.confirm(expense?.receiptUrl ? '¿Querés eliminar este gasto? Su comprobante también se borra de Cloudinary.' : '¿Querés eliminar este gasto?')) return;
    removeExpense(id);
    play('removed');
    goBack(location.state?.backgroundPath === '/expenses');
  }

  return {
    expense, isLoaded, pending, hasReceipt, receiptFailed, markFailed, photo, picker, choosing,
    choose: () => setChoosing(true),
    cancelChoose: () => setChoosing(false),
    scan: () => { setChoosing(false); picker.openCamera(); },
    back, confirmRemoval, confirmReceiptRemoval, retryReceipts,
  };
}
