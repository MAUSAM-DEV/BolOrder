import assert from 'node:assert/strict';
import test from 'node:test';
import { createCustomer, getCustomerSummary, searchCustomers, updateCustomer } from './customerStore.js';

const form = { name: ' Rina Rao ', phone: '+91 98765 43210', notes: 'Prefers WhatsApp' };
test('customers can be created and edited with duplicate protection', () => {
  const created = createCustomer([], form, '2026-11-30T00:00:00.000Z');
  assert.deepEqual(created.errors, {}); assert.equal(created.customer.name, 'Rina Rao'); assert.equal(created.customer.createdAt, created.customer.updatedAt);
  const duplicate = createCustomer([created.customer], { ...form, name: 'rina   rao' }); assert.equal(duplicate.duplicate, true); assert.equal(duplicate.customers.length, 1);
  const edited = updateCustomer([created.customer], created.customer.id, { ...form, name: 'Rina Sharma' }); assert.equal(edited.customers[0].name, 'Rina Sharma');
  assert.equal(searchCustomers(edited.customers, '98765').length, 1);
});
test('customer summaries include history, purchase total, outstanding balance, and last order date', () => {
  const customer = { id: 'c1', name: 'Rina Rao' };
  const orders = [{ id: 'o1', customerId: 'c1', customer: 'Rina Rao', totalPaise: 10000, createdAt: '2026-11-28', status: 'Completed' }, { id: 'o2', customer: 'Rina Rao', total: 50, createdAt: '2026-11-29', status: 'Ready' }, { id: 'o3', customer: 'Rina Rao', total: 20, status: 'Cancelled' }];
  const payments = [{ orderId: 'o1', amountPaise: 3000 }];
  const summary = getCustomerSummary(customer, orders, payments);
  assert.equal(summary.orders.length, 3); assert.equal(summary.totalPurchasesPaise, 15000); assert.equal(summary.outstandingPaise, 12000); assert.equal(summary.lastOrderDate, '2026-11-29');
});
