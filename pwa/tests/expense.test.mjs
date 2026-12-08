import test from 'node:test';
import assert from 'node:assert/strict';
import { formatAmount, filterExpenses, totalAmount, validateExpense } from '../src/utils/expense.js';
import { dateInBuenosAires, validateExpense as validateApiExpense } from '../worker/index.js';

test('display rules and filters use the Sprint 3 model', () => {
  const items = [{ id: 'a', title: 'Supermercado', amount: 25000, category: 'Alimentos', createdAt: '2026-10-10T12:00:00' }];
  assert.match(formatAmount(25000), /^\$\s25\.000$/);
  assert.equal(filterExpenses(items, { query: 'supermercado' }).length, 1);
  assert.equal(filterExpenses(items, { period: 'Hoy' }, new Date(2026, 9, 10)).length, 1);
  assert.equal(validateExpense({ name: ' Test ', amount: '1', category: 'Otros' }).expense.title, 'Test');
});

test('client and Worker reject invalid amounts and accept decimal input', () => {
  assert.match(validateExpense({ name: 'Test', amount: '0', category: 'Otros' }).error, /mayor que cero/);
  assert.equal(validateExpense({ name: 'Test', amount: '250,50', category: 'Otros' }).expense.amount, 250.5);
  assert.equal(validateExpense({ name: ' Test ', amount: '1', category: 'Otros' }).expense.title, 'Test');
  assert.match(validateApiExpense(null).error, /inválidos/);
  assert.match(validateApiExpense({ name: 'Test', amount: '0', category: 'Otros' }).error, /mayor que cero/);
  assert.deepEqual(validateApiExpense({ name: ' Test ', amount: '25,50', category: 'Otros' }).expense, { name: 'Test', amount: 25.5, category: 'Otros', notes: null });
});

test('Worker expense dates use the civil day in Buenos Aires across UTC midnight', () => {
  assert.equal(dateInBuenosAires(new Date('2026-10-28T02:30:00.000Z')), '2026-10-27');
});

test('totalAmount suma los montos de la lista', () => {
  assert.equal(totalAmount([{ amount: 25000 }, { amount: 18000.5 }]), 43000.5);
  assert.equal(totalAmount([]), 0);
});
