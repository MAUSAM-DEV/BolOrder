import assert from 'node:assert/strict';
import test from 'node:test';
import { getCommandTarget, parseBusinessCommand } from './voiceCommands.js';

test('voice assistant identifies read-only queries and mutation drafts', () => {
  assert.deepEqual(parseBusinessCommand("Show today's pickups."), { kind: 'query', query: 'today-pickups' });
  assert.equal(parseBusinessCommand('Show pending payments').query, 'pending-payments');
  assert.equal(parseBusinessCommand('Mark order number five as ready').approvalRequired, true);
  assert.equal(parseBusinessCommand('Rina paid 500 rupees through UPI').amountPaise, 50000);
  assert.equal(parseBusinessCommand('Create a new order for two chocolate cakes').action, 'create-order');
  assert.equal(parseBusinessCommand('Make something happen').kind, 'unknown');
  assert.deepEqual(parseBusinessCommand('Find Rina’s previous orders'), { kind: 'query', query: 'customer-orders', customerName: 'Rina' });
  assert.equal(parseBusinessCommand('Rina paid through UPI').amountPaise, null);
});
test('order voice actions resolve to an existing open order only', () => {
  const orders = [{ id: 'o1', pickup: '2026-12-01', status: 'Confirmed' }, { id: 'o2', pickup: '2026-12-02', status: 'Completed' }, { id: 'o3', pickup: '2026-12-03', status: 'Preparing' }];
  assert.equal(getCommandTarget({ action: 'order-ready', orderOrdinal: 2 }, orders).order.id, 'o3');
  assert.equal(getCommandTarget({ action: 'order-ready', orderOrdinal: 4 }, orders).error, 'That order number is not in the current open order list.');
});
