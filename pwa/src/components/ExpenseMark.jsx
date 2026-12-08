// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Marca a la izquierda de cada gasto, en este orden:
// foto pendiente de subir → miniatura de Cloudinary → ícono de la categoría (también si la miniatura falla).
import { useState } from 'react';
import { categoryStyle } from '../data/categoryStyles.js';
import { getReceiptThumbnail } from '../services/cloudinary.js';
import Icon from './Icon.jsx';

export default function ExpenseMark({ expense, pending }) {
  const [failedReceipt, setFailedReceipt] = useState(null);
  const category = categoryStyle(expense.category);
  const thumbnail = expense.receiptUrl && expense.receiptUrl !== failedReceipt ? getReceiptThumbnail(expense.receiptUrl, 144, 144) : null;
  if (pending) return <span className="expense-mark has-receipt"><img src={pending.previewUrl} alt={`Comprobante de ${expense.title}, pendiente de subir`} /><span className="receipt-pending-badge" title="Comprobante pendiente de subir"><Icon name="refresh" size={11} /></span></span>;
  if (thumbnail) return <span className="expense-mark has-receipt"><img src={thumbnail} alt={`Comprobante de ${expense.title}`} loading="lazy" onError={() => setFailedReceipt(expense.receiptUrl)} /></span>;
  return <span className="expense-mark" style={{ background: category.background, color: category.color }}><Icon name={category.icon} size={26} /></span>;
}
