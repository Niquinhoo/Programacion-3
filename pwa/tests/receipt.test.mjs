import test from 'node:test';
import assert from 'node:assert/strict';
import { amountsInLine, findMerchant, findTotal, guessCategory, parseAmount, parseReceipt, toAmountInput } from '../src/utils/receipt.js';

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
