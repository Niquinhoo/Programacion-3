// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Fila de un gasto en las listas; lleva al detalle.
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useExpenses } from '../context/ExpensesContext.jsx';
import { getReceiptThumbnail } from '../services/cloudinary.js';
import { formatAmount, formatDate } from '../utils/expense.js';
import Icon from './Icon.jsx';

const categories = {
  Alimentos: { icon: 'cart-outline', color: '#08A94E', background: '#DFF8E9' },
  Transporte: { icon: 'car-outline', color: '#087FF5', background: '#E0F0FF' },
  Servicios: { icon: 'wifi-outline', color: '#9C23D5', background: '#F4E5FC' },
  Otros: { icon: 'receipt-outline', color: '#C37500', background: '#FFF3D6' },
};

export default function ExpenseCard({ expense }) {
  const location = useLocation();
  // Foto en la cola (sin conexión o recién cambiada): se muestra la copia local hasta que se suba.
  const pending = useExpenses().pendingReceipts[expense.id];
  // Si la miniatura no carga (sin conexión, por ejemplo), vuelve el ícono de la categoría.
  const [failedReceipt, setFailedReceipt] = useState(null);
  const category = categories[expense.category] || categories.Otros;
  const thumbnail = expense.receiptUrl && expense.receiptUrl !== failedReceipt ? getReceiptThumbnail(expense.receiptUrl, 144, 144) : null;
  return <li className="expense-item"><Link className="expense-card" data-vibration="open" to={`/expenses/${expense.id}`} state={{ backgroundPath: location.pathname }}>
    <span className="visually-hidden">Ver detalle de </span>
    {pending
      ? <span className="expense-mark has-receipt"><img src={pending.previewUrl} alt={`Comprobante de ${expense.title}, pendiente de subir`} /><span className="receipt-pending-badge" title="Comprobante pendiente de subir"><Icon name="refresh" size={11} /></span></span>
      : thumbnail
      ? <span className="expense-mark has-receipt"><img src={thumbnail} alt={`Comprobante de ${expense.title}`} loading="lazy" onError={() => setFailedReceipt(expense.receiptUrl)} /></span>
      : <span className="expense-mark" style={{ background: category.background, color: category.color }}><Icon name={category.icon} size={26} /></span>}
    <span className="expense-info"><strong title={expense.title}>{expense.title}</strong><span className="expense-category">{expense.category}</span></span>
    <span className="expense-amount"><strong title={formatAmount(expense.amount)}>{formatAmount(expense.amount)}</strong><time dateTime={expense.createdAt}>{formatDate(expense.createdAt)}</time></span><Icon name="chevron-forward" size={18} className="chevron" />
  </Link></li>;
}
