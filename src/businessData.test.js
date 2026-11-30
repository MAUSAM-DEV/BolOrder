import assert from 'node:assert/strict';
import test from 'node:test';
import { loadBusinessData, writeDataSchemaVersion, DATA_SCHEMA_VERSION, DATA_VERSION_KEY } from './businessData.js';
import { ORDERS_STORAGE_KEY, writeOrders } from './orderStore.js';
import { PAYMENTS_STORAGE_KEY, writePayments } from './paymentStore.js';
import { PROFILE_STORAGE_KEY } from './profileStore.js';
import { PRODUCTS_STORAGE_KEY } from './productStore.js';
import { CUSTOMERS_STORAGE_KEY } from './customerStore.js';

function memoryStorage(seed = {}) { const data = new Map(Object.entries(seed)); return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), data }; }

test('business data upgrade preserves every legacy business key and migrates once', () => {
  const originalOrder = { id: 'BO-old', customer: 'Rina Rao', product: 'Cake', quantity: 2, pickup: '2026-12-05', advance: 12.34, total: 90, status: 'In progress', notes: 'keep me', customField: 'keep this too' };
  const originalProfile = JSON.stringify({ sellerName: 'Asha', shopName: 'Asha Kitchen', businessType: 'Bakery', preferredLanguage: 'hi-IN' });
  const storage = memoryStorage({ [ORDERS_STORAGE_KEY]: JSON.stringify([originalOrder]), [PROFILE_STORAGE_KEY]: originalProfile });
  const initial = loadBusinessData([], { storageProvider: () => storage });
  assert.equal(initial.storageError, null); assert.equal(initial.orders[0].id, originalOrder.id); assert.equal(initial.orders[0].customer, originalOrder.customer); assert.equal(initial.orders[0].total, originalOrder.total); assert.equal(initial.orders[0].status, 'In progress'); assert.equal(initial.orders[0].customField, 'keep this too');
  assert.equal(initial.orders[0].lifecycleState, 'Preparing'); assert.equal(initial.payments[0].amountPaise, 1234);
  assert.ok(initial.orders[0].activity.some((event) => event.type === 'payment-received' && event.paymentId === 'legacy-advance:BO-old'));
  assert.equal(initial.profile.preferredLanguage, 'hi-IN');
  assert.equal(writeOrders(initial.orders, () => storage), true); assert.equal(writePayments(initial.payments, () => storage), true); assert.equal(writeDataSchemaVersion(() => storage), true);
  const reloaded = loadBusinessData([], { storageProvider: () => storage });
  assert.equal(reloaded.orders.length, 1); assert.equal(reloaded.payments.length, 1); assert.equal(reloaded.payments[0].id, 'legacy-advance:BO-old'); assert.equal(storage.getItem(PROFILE_STORAGE_KEY), originalProfile);
  assert.equal(storage.getItem(DATA_VERSION_KEY), String(DATA_SCHEMA_VERSION)); assert.ok(storage.getItem(PRODUCTS_STORAGE_KEY) === null); assert.ok(storage.getItem(CUSTOMERS_STORAGE_KEY) === null);
});

test('malformed saved business data surfaces a read-only error without replacing source records', () => {
  const storage = memoryStorage({ [ORDERS_STORAGE_KEY]: '{broken', [PAYMENTS_STORAGE_KEY]: '[not-json' });
  const before = storage.getItem(ORDERS_STORAGE_KEY);
  const loaded = loadBusinessData([{ id: 'seed', customer: 'Seed', product: 'Seed', pickup: '2026-12-01', total: 1, status: 'Confirmed' }], { storageProvider: () => storage });
  assert.ok(loaded.storageError); assert.equal(storage.getItem(ORDERS_STORAGE_KEY), before); assert.ok(loaded.storageErrors.length >= 1);
});
