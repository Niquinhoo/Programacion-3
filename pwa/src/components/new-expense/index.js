// [BARREL — única puerta de entrada de la carpeta (re-exporta).]
// Área: alta de un gasto (US 2, 3 y 4).
//
//   NewExpenseModal.jsx       ← entrada: solo orquesta los hooks y arma la pantalla
//   ├── useExpenseDraft.js      valores del formulario + marcas «completado» / «revisar»
//   │   └── scanMessages.js       doubtfulFields(): qué campo revisar según el motivo de la lectura
//   ├── useReceiptScanner.js    foto → comprobante optimizado + lectura (OCR local, IA si duda)
//   │   └── scanMessages.js       textos del resultado de la lectura
//   ├── useSaveExpense.js       validar → subir a Cloudinary o encolar offline → addExpense
//   ├── ReceiptScanCard.jsx     vista previa, estado de la lectura y pesos
//   ├── ExpenseFormFields.jsx   nombre, monto, categoría y notas
//   ├── UploadErrorPanel.jsx    falló la subida: reintentar / más tarde / sin comprobante
//   ├── SaveButton.jsx          Guardar con spinner mientras sube
//   ├── SaveSuccess.jsx         confirmación «Gasto guardado»
//   └── NotesToggle.jsx         botón del encabezado para mostrar las notas
//
// Afuera de la carpeta usa: receipt-picker (fuentes de la foto), utils/receipt (lectura), services/*.
export { default } from './NewExpenseModal.jsx';
