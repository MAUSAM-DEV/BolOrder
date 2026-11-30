export const PAYMENTS_STORAGE_KEY = 'bolorder.payments.v1';
const paymentId = () => `PY-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`}`;
const localToday = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };

export function rupeesToPaise(rupees) {
  const value = Number(rupees);
  if (!Number.isFinite(value) || value < 0) throw new TypeError('Rupee value must be a finite non-negative number.');
  return Math.round((value + Number.EPSILON) * 100);
}
export function paiseToRupees(paise) {
  if (!Number.isSafeInteger(paise) || paise < 0) throw new TypeError('Paise must be a non-negative integer.');
  return paise / 100;
}
export function validatePayment(payment, orderTotalPaise, alreadyPaidPaise = 0) {
  const errors = {};
  if (!Number.isSafeInteger(payment.amountPaise) || payment.amountPaise < 1) errors.amountPaise = 'Enter a payment greater than zero.';
  if (!['Cash', 'UPI', 'Bank transfer', 'Other'].includes(payment.method)) errors.method = 'Choose a payment method.';
  if (!payment.paymentDate || Number.isNaN(Date.parse(payment.paymentDate))) errors.paymentDate = 'Choose a valid payment date.';
  if (!errors.amountPaise && payment.amountPaise + alreadyPaidPaise > orderTotalPaise) errors.amountPaise = 'Payment exceeds the outstanding balance.';
  return errors;
}
export function recordPayment(payments, order, form, now = new Date().toISOString()) {
  const totalPaise = Number.isSafeInteger(order.totalPaise) ? order.totalPaise : rupeesToPaise(order.total || 0);
  const alreadyPaidPaise = payments.filter((payment) => payment.orderId === order.id).reduce((sum, payment) => sum + payment.amountPaise, 0);
  const errors = validatePayment(form, totalPaise, alreadyPaidPaise);
  if (Object.keys(errors).length) return { payments, payment: null, errors };
  const payment = { id: paymentId(), orderId: order.id, amountPaise: form.amountPaise, method: form.method, paymentDate: form.paymentDate, note: String(form.note ?? '').trim(), createdAt: now };
  return { payments: [...payments, payment], payment, errors: {} };
}
export function preparePaymentReview(orders, payments, form) {
  const errors = {};
  const order = orders.find((candidate) => candidate.id === form.orderId);
  if (!order) errors.order = 'Choose an order that is still available.';
  if (order && (order.lifecycleState || order.status) === 'Cancelled') errors.order = 'Payments cannot be recorded for a cancelled order.';
  let amountPaise = 0;
  try { amountPaise = form.amount === '' || form.amount == null ? 0 : rupeesToPaise(form.amount); }
  catch { errors.amountPaise = 'Enter a valid payment amount in rupees.'; }
  if (!errors.amountPaise && (!Number.isSafeInteger(amountPaise) || amountPaise < 1)) errors.amountPaise = 'Enter a payment greater than zero.';
  if (!order) return { review: null, errors };
  const summary = paymentSummary(order, payments);
  if (summary.outstandingPaise <= 0) errors.amountPaise = 'This order is already fully paid.';
  if (!errors.amountPaise && amountPaise > summary.outstandingPaise) errors.amountPaise = 'Payment exceeds the outstanding balance.';
  const paymentDate = String(form.paymentDate || '');
  if (!paymentDate || Number.isNaN(Date.parse(paymentDate))) errors.paymentDate = 'Choose a valid payment date.';
  if (!['Cash', 'UPI', 'Bank transfer', 'Other'].includes(form.method)) errors.method = 'Choose a payment method.';
  if (Object.keys(errors).length) return { review: null, errors };
  return { review: {
    reviewId: paymentId(), order, orderId: order.id, amountPaise, method: form.method,
    paymentDate, note: String(form.note ?? '').trim(), totalPaise: summary.totalPaise,
    previousPaidPaise: summary.paidPaise,
    remainingPaise: summary.outstandingPaise - amountPaise,
    status: summary.outstandingPaise === amountPaise ? 'Paid' : 'Partially paid',
  }, errors: {} };
}
export function confirmPaymentReview(payments, review, now = new Date().toISOString()) {
  if (!review?.reviewId || !review.order) return { payments, payment: null, errors: { review: 'Payment review is no longer available.' }, duplicate: false };
  const existing = payments.find((payment) => payment.reviewId === review.reviewId);
  if (existing) return { payments, payment: existing, errors: {}, duplicate: true };
  const result = recordPayment(payments, review.order, review, now);
  if (Object.keys(result.errors).length) return { ...result, duplicate: false };
  const payment = { ...result.payment, reviewId: review.reviewId };
  return { payments: [...payments, payment], payment, errors: {}, duplicate: false };
}
export function paymentSummary(order, payments) {
  const totalPaise = Number.isSafeInteger(order.totalPaise) ? order.totalPaise : rupeesToPaise(order.total || 0);
  const paidPaise = payments.filter((payment) => payment.orderId === order.id).reduce((sum, payment) => sum + payment.amountPaise, 0);
  return { totalPaise, paidPaise, outstandingPaise: Math.max(0, totalPaise - paidPaise), state: totalPaise > 0 && paidPaise >= totalPaise ? 'Paid' : paidPaise > 0 ? 'Partially paid' : 'Unpaid', overdue: order.pickup < localToday() && paidPaise < totalPaise && (order.lifecycleState || order.status) !== 'Cancelled' };
}
export function migrateLegacyAdvances(orders, payments) {
  const next = [...payments]; const existing = new Set(next.map((payment) => payment.id));
  for (const order of orders) {
    const amountPaise = rupeesToPaise(order.advance || 0);
    const id = `legacy-advance:${order.id}`;
    if (amountPaise > 0 && !existing.has(id)) {
      next.push({ id, orderId: order.id, amountPaise, method: 'Other', paymentDate: order.createdAt?.slice(0, 10) || order.pickup || localToday(), note: 'Opening balance migrated from the original advance field.', createdAt: order.createdAt || new Date().toISOString(), legacy: true });
      existing.add(id);
    }
  }
  return next;
}
export function readPayments(storageProvider = () => globalThis.localStorage) {
  try { const raw = storageProvider().getItem(PAYMENTS_STORAGE_KEY); const saved = raw === null ? [] : JSON.parse(raw); const valid = Array.isArray(saved) && saved.every((item) => item && typeof item.id === 'string' && typeof item.orderId === 'string' && Number.isSafeInteger(item.amountPaise) && item.amountPaise > 0 && typeof item.method === 'string' && typeof item.paymentDate === 'string'); return valid ? { data: saved, error: null } : { data: [], error: 'Payment history is not a valid list. It has been left untouched.' }; }
  catch { return { data: [], error: 'Payment history could not be read. It has been left untouched.' }; }
}
export function writePayments(payments, storageProvider = () => globalThis.localStorage) {
  try { storageProvider().setItem(PAYMENTS_STORAGE_KEY, JSON.stringify(payments)); return true; } catch { return false; }
}
