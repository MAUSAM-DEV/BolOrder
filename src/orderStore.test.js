import assert from 'node:assert/strict';
import test from 'node:test';
import { ORDERS_STORAGE_KEY, readOrders, updateOrder, validateOrderEdit, writeOrders } from './orderStore.js';

const validForm = {
  customer: '  Rina Rao ',
  product: 'Eggless chocolate cake',
  quantity: '3',
  pickup: '2026-12-05',
  advance: '500',
  notes: '  Saturday pickup  ',
};

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('valid order edits pass validation and reject missing or invalid values', () => {
  assert.deepEqual(validateOrderEdit(validForm), {});
  assert.deepEqual(validateOrderEdit({ ...validForm, customer: ' ', quantity: '1.5', pickup: '2026-02-30', advance: '' }), {
    customer: 'Enter the customer’s name.',
    quantity: 'Quantity must be a whole number of at least 1.',
    advance: 'Enter an advance of zero or more.',
    pickup: 'Choose a valid pickup date.',
  });
});

test('editing an order changes only editable fields and preserves its status and other details', () => {
  const original = { id: 'BO-1047', customer: 'Arjun Nair', product: 'Kurta alteration', quantity: 1, pickup: '2026-12-01', advance: 0, total: 850, status: 'In progress', internalTag: 'sample' };
  const result = updateOrder([original], original.id, validForm);
  assert.deepEqual(result[0], {
    ...original,
    customer: 'Rina Rao',
    product: 'Eggless chocolate cake',
    quantity: 3,
    pickup: '2026-12-05',
    advance: 500,
    notes: 'Saturday pickup',
  });
  assert.equal(result.length, 1);
  assert.equal(original.customer, 'Arjun Nair');
});

test('edited orders round-trip through LocalStorage without duplicating the order', () => {
  const storage = memoryStorage();
  const initial = [{ id: 'BO-1047', customer: 'Arjun Nair', status: 'Ready', total: 850 }];
  const edited = updateOrder(initial, 'BO-1047', validForm);
  assert.equal(writeOrders(edited, () => storage), true);
  const restored = readOrders([], () => storage);
  assert.equal(restored.length, 1);
  assert.equal(restored[0].id, 'BO-1047');
  assert.equal(restored[0].status, 'Ready');
  assert.equal(restored[0].customer, 'Rina Rao');
  assert.equal(storage.getItem(ORDERS_STORAGE_KEY), JSON.stringify(restored));
});

test('unavailable storage falls back cleanly and reports failed writes', () => {
  const fallback = [{ id: 'fallback' }];
  const brokenStorage = () => { throw new Error('storage disabled'); };
  assert.equal(readOrders(fallback, brokenStorage), fallback);
  assert.equal(writeOrders([], brokenStorage), false);
});
