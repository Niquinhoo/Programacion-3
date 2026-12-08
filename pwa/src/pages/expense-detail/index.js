// [BARREL — única puerta de entrada de la carpeta (re-exporta).]
// Área: detalle de un gasto, con cambio y borrado de comprobante (US 6 / Bonus).
//
//   ExpenseDetailScreen.jsx   ← entrada: solo arma la pantalla
//   ├── useExpenseDetail.js     busca el gasto, sigue su comprobante, navega y confirma borrados
//   ├── ReceiptPendingNotice.jsx aviso «pendiente de subir» / error con Reintentar
//   ├── ExpenseSummaryCard.jsx  monto, categoría, fecha y notas
//   ├── ReceiptThumbnail.jsx    miniatura: pendiente de subir → Cloudinary → aviso → sin comprobante
//   ├── ReceiptViewer.jsx       visor a pantalla completa (<dialog>)
//   ├── ReceiptEditActions.jsx  Cambiar / Agregar / Quitar comprobante
//   └── useReceiptPhoto.js      optimiza la foto nueva (sin OCR) y la entrega a la cola del Context
//
// Afuera de la carpeta usa: receipt-picker (fuentes de la foto), context/ExpensesContext.jsx.
export { default } from './ExpenseDetailScreen.jsx';
