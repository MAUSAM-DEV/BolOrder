import assert from 'node:assert/strict';
import test from 'node:test';
import { migrateOrder, transitionOrder, validNextStates } from './orderStore.js';

test('legacy lifecycle migration keeps order ids, totals, customer names, and original statuses', () => {
  const original = { id: 'BO-1', customer: 'Rina Rao', total: 850, status: 'In progress', advance: 100, custom: 'keep' };
  const migrated = migrateOrder(original, '2026-11-30T00:00:00Z');
  assert.equal(migrated.id, original.id); assert.equal(migrated.customer, original.customer); assert.equal(migrated.total, original.total); assert.equal(migrated.status, 'In progress'); assert.equal(migrated.lifecycleState, 'Preparing'); assert.equal(migrated.totalPaise, 85000); assert.equal(migrated.custom, 'keep');
  assert.equal(migrateOrder(migrated).activity.length, migrated.activity.length);
});
test('order lifecycle accepts only valid transitions and appends a status timeline event', () => {
  const original = migrateOrder({ id: 'BO-2', status: 'Confirmed' }, '2026-11-30T00:00:00Z');
  const preparing = transitionOrder([original], original.id, 'Preparing', '2026-11-30T01:00:00Z');
  assert.equal(preparing.orders[0].status, 'Preparing'); assert.equal(preparing.orders[0].activity.at(-1).label, 'Preparation started');
  assert.ok(transitionOrder(preparing.orders, original.id, 'Completed').error);
  assert.deepEqual(validNextStates(preparing.orders[0]), ['Ready for Pickup', 'Cancelled']);
});
