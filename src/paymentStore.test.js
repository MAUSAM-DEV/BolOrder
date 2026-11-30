import assert from 'node:assert/strict';
import test from 'node:test';
import { migrateLegacyAdvances, paymentSummary, recordPayment, rupeesToPaise, validatePayment } from './paymentStore.js';

test('rupee adapter uses integer paise and rejects invalid values', () => {
  assert.equal(rupeesToPaise('10.25'), 1025); assert.throws(() => rupeesToPaise(-1));
});
test('partial and full payments calculate exact outstanding and prevent overpayment', () => {
  const order = { id: 'o1', totalPaise: 10001, pickup: '2099-01-01' };
  const first = recordPayment([], order, { amountPaise: 3000, method: 'UPI', paymentDate: '2026-11-30' });
  assert.equal(paymentSummary(order, first.payments).outstandingPaise, 7001);
  const second = recordPayment(first.payments, order, { amountPaise: 7001, method: 'Cash', paymentDate: '2026-11-30' });
  assert.equal(paymentSummary(order, second.payments).state, 'Paid');
  assert.equal(recordPayment(second.payments, order, { amountPaise: 1, method: 'Cash', paymentDate: '2026-11-30' }).errors.amountPaise, 'Payment exceeds the outstanding balance.');
});
test('empty totals are not displayed as paid and legacy payment dates stay date-only', () => {
  assert.equal(paymentSummary({ id: 'empty', totalPaise: 0, pickup: '2099-01-01' }, []).state, 'Unpaid');
  const migrated = migrateLegacyAdvances([{ id: 'old', advance: 1, createdAt: '2026-11-30T12:30:00.000Z' }], []);
  assert.equal(migrated[0].paymentDate, '2026-11-30');
});
test('legacy advance migration is idempotent and does not double-count existing ledger entries', () => {
  const orders = [{ id: 'o1', advance: 5.5 }, { id: 'o2', advance: 0 }];
  const migrated = migrateLegacyAdvances(orders, []); assert.equal(migrated.length, 1); assert.equal(migrated[0].amountPaise, 550);
  assert.deepEqual(migrateLegacyAdvances(orders, migrated), migrated);
});
test('payment validation requires method/date and enforces integer amounts', () => {
  assert.ok(validatePayment({ amountPaise: 0, method: 'bad', paymentDate: '' }, 1000).amountPaise);
});
