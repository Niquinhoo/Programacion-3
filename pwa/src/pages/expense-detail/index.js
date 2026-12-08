// [BARREL — única puerta de entrada de la carpeta (re-exporta).]
// Área: detalle de un gasto, con cambio y borrado de comprobante (US 6 / Bonus).
//
//   ExpenseDetailScreen.jsx   ← entrada: busca el gasto, navega y confirma borrados
//   ├── ExpenseSummaryCard.jsx  monto, categoría, fecha y notas
//   ├── ReceiptThumbnail.jsx    miniatura: pendiente de subir → Cloudinary → aviso → sin comprobante
//   ├── ReceiptViewer.jsx       visor a pantalla completa (<dialog>)
//   ├── ReceiptEditActions.jsx  Cambiar / Agregar / Quitar comprobante
//   └── useReceiptPhoto.js      optimiza la foto nueva (sin OCR) y la entrega a la cola del Context
//
// Afuera de la carpeta usa: receipt-picker (fuentes de la foto), context/ExpensesContext.jsx.
export { default } from './ExpenseDetailScreen.jsx';
