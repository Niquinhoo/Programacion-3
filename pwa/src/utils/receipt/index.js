// [BARREL — única puerta de entrada de la carpeta (re-exporta).]
// Área: lectura de tickets argentinos → propuesta de gasto. Es una propuesta: la persona siempre revisa.
//
//   readTicket.js           ← entrada: decide el motor (OCR local primero, IA si duda)
//   ├── parseReceipt.js       motor 1: texto del OCR → propuesta
//   │   ├── total.js            findTotal: la línea «TOTAL», de abajo hacia arriba
//   │   ├── merchant.js         findMerchant: el comercio en las primeras líneas
//   │   ├── category.js         guessCategory: palabras clave
//   │   └── date.js             findDate
//   ├── fromAiReceipt.js      motor 2: respuesta del Worker → la misma propuesta
//   ├── amount.js             parseAmount / amountsInLine / toAmountInput
//   └── text.js               normalize, fixDigits (O→0, l→1), titleCase
export { amountsInLine, parseAmount, toAmountInput } from './amount.js';
export { guessCategory } from './category.js';
export { findDate } from './date.js';
export { fromAiReceipt } from './fromAiReceipt.js';
export { findMerchant } from './merchant.js';
export { MIN_OCR_CONFIDENCE, parseReceipt } from './parseReceipt.js';
export { readTicket } from './readTicket.js';
export { findTotal } from './total.js';
