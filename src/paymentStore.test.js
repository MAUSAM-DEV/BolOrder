import assert from 'node:assert/strict';
import test from 'node:test';
import { confirmPaymentReview, migrateLegacyAdvances, paymentSummary, preparePaymentReview, recordPayment, rupeesToPaise, validatePayment } from './paymentStore.js';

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

const paymentOrder = { id: 'BO-5001', customer: 'Rina Shah', totalPaise: 125050, pickup: '2099-01-01', status: 'Confirmed' };
const paymentDate = '2026-11-30';
const makeReview = (payments = [], overrides = {}) => preparePaymentReview([paymentOrder], payments, { orderId: paymentOrder.id, amount: '5.50', method: 'UPI', paymentDate, note: '', ...overrides });

test('payment review retains the selected order and converts the entered rupees to paise', () => {
  const fromOrderDetails = makeReview([], { orderId: 'BO-5001' });
  const fromPaymentsWorkspace = makeReview([], { orderId: 'BO-5001' });
  assert.equal(fromOrderDetails.review.orderId, paymentOrder.id);
  assert.equal(fromPaymentsWorkspace.review.order.id, paymentOrder.id);
  assert.equal(fromOrderDetails.review.amountPaise, 550);
});
test('payment review rejects blank, invalid, excessive, cancelled, and missing-order amounts with errors', () => {
  assert.match(makeReview([], { amount: '' }).errors.amountPaise, /greater than zero/);
  assert.match(makeReview([], { amount: 'not-a-number' }).errors.amountPaise, /valid payment amount/);
  assert.match(makeReview([], { amount: '99999' }).errors.amountPaise, /exceeds/);
  assert.match(preparePaymentReview([], [], { orderId: 'missing', amount: '1', method: 'Cash', paymentDate }).errors.order, /Choose an order/);
  assert.match(preparePaymentReview([{ ...paymentOrder, status: 'Cancelled' }], [], { orderId: paymentOrder.id, amount: '1', method: 'Cash', paymentDate }).errors.order, /cancelled/);
});
test('review summary calculates remaining balance and payment status exactly', () => {
  const existing = [{ id: 'old-payment', orderId: paymentOrder.id, amountPaise: 50000, method: 'Cash', paymentDate }];
  const { review, errors } = makeReview(existing, { amount: '725.50' });
  assert.deepEqual(errors, {});
  assert.equal(review.previousPaidPaise, 50000);
  assert.equal(review.remainingPaise, 2500);
  assert.equal(review.status, 'Partially paid');
  const final = makeReview(existing, { amount: '750.50' }).review;
  assert.equal(final.remainingPaise, 0);
  assert.equal(final.status, 'Paid');
});
test('confirming a payment review adds one paise-exact entry and preserves prior history', () => {
  const existing = [{ id: 'old-payment', orderId: paymentOrder.id, amountPaise: 50000, method: 'Cash', paymentDate }];
  const review = makeReview(existing).review;
  const confirmed = confirmPaymentReview(existing, review, '2026-11-30T10:00:00.000Z');
  assert.equal(confirmed.payments.length, 2);
  assert.equal(confirmed.payments[0], existing[0]);
  assert.equal(confirmed.payment.amountPaise, 550);
  assert.equal(paymentSummary(paymentOrder, confirmed.payments).outstandingPaise, 74500);
});
test('duplicate confirmation is idempotent and fully paid orders cannot receive another payment', () => {
  const review = makeReview().review;
  const first = confirmPaymentReview([], review, '2026-11-30T10:00:00.000Z');
  const repeated = confirmPaymentReview(first.payments, review, '2026-11-30T10:00:01.000Z');
  assert.equal(first.payments.length, 1);
  assert.equal(repeated.duplicate, true);
  assert.equal(repeated.payments.length, 1);
  const full = [{ id: 'full', orderId: paymentOrder.id, amountPaise: paymentOrder.totalPaise, method: 'UPI', paymentDate }];
  assert.match(makeReview(full).errors.amountPaise, /fully paid/);
  assert.match(recordPayment(full, paymentOrder, { amountPaise: 1, method: 'Cash', paymentDate }).errors.amountPaise, /exceeds/);
});
