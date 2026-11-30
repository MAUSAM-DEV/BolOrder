import assert from 'node:assert/strict';
import test from 'node:test';
import { createCustomer, customerTransactionSummary, deleteCustomer, findCustomerCandidates, getCustomerSummary, matchCustomers, searchCustomers, setCustomerArchived, updateCustomer } from './customerStore.js';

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
test('ambiguous voice customer matches remain candidates until one saved customer is selected', () => {
  const customers = [{ id: 'c1', name: 'Rina Shah', phone: '' }, { id: 'c2', name: 'Rina Sharma', phone: '' }, { id: 'c3', name: 'Mina Shah', phone: '' }];
  assert.deepEqual(matchCustomers(customers, 'Rina'), customers.slice(0, 2));
  assert.deepEqual(matchCustomers(customers, 'Rina Shah'), [customers[0]]);
  assert.deepEqual(matchCustomers(customers, '   '), []);
});
test('customer archive and restore preserve identifiers, contact details, notes, and linked history', () => {
  const customer = { id: 'CU-RINA', name: 'Rina Shah', phone: '+91 98765 43210', notes: 'Prefers calls', createdAt: '2026-11-01', updatedAt: '2026-11-02' };
  const orders = [{ id: 'BO-1', customerId: customer.id, customer: customer.name, totalPaise: 25000 }];
  const payments = [{ id: 'PY-1', orderId: 'BO-1', amountPaise: 5000 }];
  const archived = setCustomerArchived([customer], customer.id, true, '2026-12-01');
  assert.equal(archived[0].id, customer.id);
  assert.equal(archived[0].phone, customer.phone);
  assert.equal(archived[0].notes, customer.notes);
  assert.equal(archived[0].createdAt, customer.createdAt);
  assert.equal(archived[0].archived, true);
  assert.equal(findCustomerCandidates(archived, 'Rina Shah').length, 1);
  assert.equal(orders[0].customerId, customer.id);
  assert.equal(payments[0].orderId, orders[0].id);
  const restored = setCustomerArchived(archived, customer.id, false, '2026-12-02');
  assert.equal(restored[0].archived, false);
  assert.equal(restored[0].id, customer.id);
  assert.equal(restored[0].phone, customer.phone);
  assert.equal(restored[0].notes, customer.notes);
});
test('customer search candidates resolve a careful one-character ASR variation and return no false match', () => {
  const customers = [{ id: 'c1', name: 'Rina Sharma', phone: '' }, { id: 'c2', name: 'Rina Rao', phone: '' }, { id: 'c3', name: 'Meera Shah', phone: '' }];
  assert.deepEqual(findCustomerCandidates(customers, 'Rena'), customers.slice(0, 2));
  assert.deepEqual(findCustomerCandidates(customers, 'Zoya'), []);
});
test('permanent deletion is allowed only without linked orders or payments', () => {
  const customer = { id: 'CU-DELETE', name: 'Asha Das', phone: '', notes: '' };
  const clean = deleteCustomer([customer], customer.id, [], []);
  assert.equal(clean.error, null);
  assert.equal(clean.deleted.id, customer.id);
  assert.equal(clean.customers.length, 0);

  const legacyOrder = { id: 'BO-legacy', customer: customer.name, total: 100 };
  const payment = { id: 'PY-old', orderId: legacyOrder.id, amountPaise: 1000 };
  assert.equal(customerTransactionSummary(customer, [legacyOrder], [payment]).canDelete, false);
  const blocked = deleteCustomer([customer], customer.id, [legacyOrder], [payment]);
  assert.match(blocked.error, /linked orders or payments/);
  assert.deepEqual(blocked.customers, [customer]);
  assert.equal(payment.orderId, legacyOrder.id);
});
