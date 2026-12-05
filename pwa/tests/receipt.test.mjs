import test from 'node:test';
import assert from 'node:assert/strict';
import { amountsInLine, findMerchant, findTotal, fromAiReceipt, readTicket, guessCategory, parseAmount, parseReceipt, toAmountInput } from '../src/utils/receipt/index.js';

test('interpreta los formatos de monto de los tickets argentinos', () => {
  assert.equal(parseAmount('12.345,67'), 12345.67);
  assert.equal(parseAmount('12345,67'), 12345.67);
  assert.equal(parseAmount('12345.67'), 12345.67);
  assert.equal(parseAmount('1.234'), 1234);
  assert.equal(parseAmount('1,5'), 1.5);
  assert.equal(parseAmount('850'), 850);
  assert.equal(parseAmount('0'), null);
  assert.equal(parseAmount('abc'), null);
});

test('corrige letras confundidas con dígitos sin tocar las palabras', () => {
  assert.deepEqual(amountsInLine('TOTAL $ 1.2O0,5O'), [1200.5]);
  assert.deepEqual(amountsInLine('Total'), []);
  assert.deepEqual(amountsInLine('TOTAL S1.500'), [1500]);
});

test('el total gana sobre el subtotal y el IVA, aunque esté en la línea siguiente', () => {
  assert.deepEqual(findTotal(['SUBTOTAL 1.000,00', 'IVA 21% 210,00', 'TOTAL $ 1.210,00']), { amount: 1210, guessed: false });
  assert.deepEqual(findTotal(['Subtotal 500', 'TOTAL', '$ 500,00']), { amount: 500, guessed: false });
  assert.deepEqual(findTotal(['Coca 1,5L $ 2.300,00', 'Pan $ 1.100,00', 'Efectivo']), { amount: 2300, guessed: true });
  assert.equal(findTotal(['Gracias por su compra']), null);
});

test('el comercio es la primera línea con texto que no es un dato fiscal', () => {
  assert.equal(findMerchant(['C.U.I.T. 30-12345678-9', 'SUPERMERCADO LA ESQUINA', 'Av. Siempre Viva 123']), 'Supermercado La Esquina');
  assert.equal(findMerchant(['12/11/2026 10:32', '#### ****']), null);
  assert.equal(findMerchant(['C.U.I.T. 30-71234567-8', 'Alfajor triple $ 1.900,00', 'Agua 500ml 1.200,00']), null);
  assert.equal(findMerchant(['Fecha 27/11/26', 'Cafe con leche 2.500 00', 'Medialunas 1200 00']), null);
  assert.equal(findMerchant(['KIOSCO 24 HS', 'Alfajor 900 00']), 'Kiosco 24 Hs');
});

test('propone la categoría por palabras clave', () => {
  assert.equal(guessCategory('YPF Nafta Super'), 'Transporte');
  assert.equal(guessCategory('Carrefour Market'), 'Alimentos');
  assert.equal(guessCategory('Edesur factura de luz'), 'Servicios');
  assert.equal(guessCategory('Farmacia Central'), 'Otros');
  assert.equal(guessCategory('gaseosa'), 'Otros');
});

test('el monto del formulario no lleva miles y usa coma decimal', () => {
  assert.equal(toAmountInput(1210), '1210');
  assert.equal(toAmountInput(1210.5), '1210,50');
});

test('un ticket completo queda listo para confirmar', () => {
  const text = `PANADERIA SAN MARTIN
C.U.I.T. 20-11111111-2
Fecha 05/11/26 Hora 09:14
2 x Medialunas      1.200,00
Cafe con leche      2.500,00
SUBTOTAL            3.700,00
TOTAL           $   3.700,00`;
  assert.deepEqual(parseReceipt(text, 88), {
    status: 'ok', reasons: [], title: 'Panaderia San Martin', amount: 3700, amountText: '3700', category: 'Alimentos', date: '05/11/2026',
  });
});

test('pide revisión si el total es una suposición o la lectura es dudosa, y falla sin total', () => {
  assert.equal(parseReceipt('KIOSCO\nAlfajor $ 900,00', 90).status, 'review');
  assert.deepEqual(parseReceipt('KIOSCO\nTOTAL 900', 50).reasons, ['low-confidence']);
  const failed = parseReceipt('ilegible ###', 30);
  assert.equal(failed.status, 'failed');
  assert.equal(failed.amountText, '');
});

test('convierte la respuesta de la IA en una propuesta', () => {
  assert.deepEqual(fromAiReceipt({ title: ' Coto ', amount: 1500.5, date: '2026-03-07', category: 'Alimentos', confidence: { amount: 0.99, title: 0.9 } }), {
    status: 'ok', reasons: [], title: 'Coto', amount: 1500.5, amountText: '1500,50', category: 'Alimentos', date: '07/03/2026',
  });
});

test('acepta la fecha de la IA en los dos formatos', () => {
  for (const date of ['14/11/2026', '2026/11/14', '2026-11-14']) assert.equal(fromAiReceipt({ amount: 1, date }).date, '14/11/2026');
});

test('marca lo dudoso de la IA y descarta lo inválido', () => {
  const doubtful = fromAiReceipt({ title: null, amount: 900, date: '2026-13-40', category: 'Viajes' });
  assert.deepEqual(doubtful.reasons, ['amount-guessed', 'no-title']);
  assert.equal(doubtful.category, 'Otros');
  assert.equal(doubtful.date, null);
  for (const bad of [undefined, null, {}, { amount: '1500' }, { amount: 0 }, { amount: -5 }, { amount: Infinity }]) assert.equal(fromAiReceipt(bad), null);
});

test('usa la IA solo cuando el OCR no es confiable', async () => {
  const text = 'COTO\nTOTAL 1.500,00';
  let calls = 0;
  const ai = async () => { calls++; return { status: 'ok', amount: 1 }; };
  assert.equal((await readTicket({ ocr: async () => ({ text, confidence: 80 }), ai })).engine, 'ocr');
  assert.equal(calls, 0);
  assert.equal((await readTicket({ ocr: async () => ({ text, confidence: 79 }), ai })).engine, 'ai');
  assert.equal((await readTicket({ ocr: async () => { throw new Error('sin modelo'); }, ai })).engine, 'ai');
  const sinIa = async () => null;
  const sinRespuesta = await readTicket({ ocr: async () => ({ text, confidence: 79 }), ai: sinIa });
  assert.equal(sinRespuesta.result.status, 'review');
  assert.equal(sinRespuesta.aiFailed, true);
  assert.ok(!(await readTicket({ ocr: async () => ({ text, confidence: 80 }), ai: sinIa })).aiFailed);
  await assert.rejects(readTicket({ ocr: async () => { throw new Error('sin modelo'); }, ai: sinIa }), /sin modelo/);
});
