// [BARREL — única puerta de entrada de la carpeta (re-exporta).]
// Área: de dónde sale la foto del comprobante. La comparten el alta (new-expense) y el detalle (expense-detail).
//
//   useReceiptPicker.js       ← estado: ¿cámara abierta?, refs de los inputs y qué hacer con la foto
//   ReceiptPicker.jsx           inputs ocultos (galería, cámara del sistema) + receipt-capture mientras está abierta
//   ReceiptSourceButtons.jsx    botones «Escanear» y «Galería»
export { default as useReceiptPicker } from './useReceiptPicker.js';
export { default as ReceiptPicker } from './ReceiptPicker.jsx';
export { default as ReceiptSourceButtons } from './ReceiptSourceButtons.jsx';
