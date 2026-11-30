export const CUSTOMERS_STORAGE_KEY = 'bolorder.customers.v1';
const norm = (value) => String(value ?? '').trim().toLocaleLowerCase('en-IN').replace(/\s+/g, ' ');
const customerId = () => `CU-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`}`;

export function validateCustomer(form) {
  const errors = {};
  if (!String(form.name ?? '').trim()) errors.name = 'Enter the customer’s name.';
  const phone = String(form.phone ?? '').trim();
  if (phone && !/^[+\d][\d\s()-]{5,19}$/.test(phone)) errors.phone = 'Enter a valid phone number or leave it blank.';
  return errors;
}
export function createCustomer(customers, form, now = new Date().toISOString()) {
  const errors = validateCustomer(form);
  if (Object.keys(errors).length) return { customers, customer: null, errors };
  const nameKey = norm(form.name); const phoneKey = norm(form.phone).replace(/\D/g, '');
  const duplicate = customers.find((customer) => norm(customer.name) === nameKey && (!phoneKey || norm(customer.phone).replace(/\D/g, '') === phoneKey));
  if (duplicate) return { customers, customer: duplicate, errors: {}, duplicate: true };
  const customer = { id: customerId(), name: String(form.name).trim(), phone: String(form.phone ?? '').trim(), notes: String(form.notes ?? '').trim(), createdAt: now, updatedAt: now };
  return { customers: [customer, ...customers], customer, errors: {}, duplicate: false };
}
export function updateCustomer(customers, id, form, now = new Date().toISOString()) {
  const errors = validateCustomer(form);
  if (Object.keys(errors).length) return { customers, errors };
  const nameKey = norm(form.name); const phoneKey = norm(form.phone).replace(/\D/g, '');
  const duplicate = customers.find((customer) => customer.id !== id && norm(customer.name) === nameKey && (!phoneKey || norm(customer.phone).replace(/\D/g, '') === phoneKey));
  if (duplicate) return { customers, errors: { name: 'A customer with this name and phone number already exists.' } };
  return { errors: {}, customers: customers.map((customer) => customer.id === id ? { ...customer, name: String(form.name).trim(), phone: String(form.phone ?? '').trim(), notes: String(form.notes ?? '').trim(), updatedAt: now } : customer) };
}
export function searchCustomers(customers, query = '') {
  const term = norm(query); return customers.filter((customer) => !term || [customer.name, customer.phone, customer.notes].some((value) => norm(value).includes(term)));
}
export function getCustomerSummary(customer, orders, payments) {
  const customerOrders = orders.filter((order) => order.customerId === customer.id || (!order.customerId && norm(order.customer) === norm(customer.name)));
  const active = customerOrders.filter((order) => (order.lifecycleState || order.status) !== 'Cancelled');
  const totalPaise = active.reduce((sum, order) => sum + (Number.isSafeInteger(order.totalPaise) ? order.totalPaise : Math.round(Number(order.total || 0) * 100)), 0);
  const paidPaise = payments.filter((payment) => active.some((order) => order.id === payment.orderId)).reduce((sum, payment) => sum + payment.amountPaise, 0);
  const dates = customerOrders.map((order) => order.createdAt || order.pickup).filter(Boolean).sort();
  return { orders: customerOrders, totalPurchasesPaise: totalPaise, outstandingPaise: Math.max(0, totalPaise - paidPaise), lastOrderDate: dates.at(-1) || null };
}
export function readCustomers(storageProvider = () => globalThis.localStorage) {
  try { const raw = storageProvider().getItem(CUSTOMERS_STORAGE_KEY); const saved = raw === null ? [] : JSON.parse(raw); const valid = Array.isArray(saved) && saved.every((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.phone === 'string' && typeof item.notes === 'string'); return valid ? { data: saved, error: null, exists: raw !== null } : { data: [], error: 'Customer data is not a valid list. It has been left untouched.', exists: true }; }
  catch { return { data: [], error: 'Customer data could not be read. It has been left untouched.', exists: true }; }
}
export function writeCustomers(customers, storageProvider = () => globalThis.localStorage) {
  try { storageProvider().setItem(CUSTOMERS_STORAGE_KEY, JSON.stringify(customers)); return true; } catch { return false; }
}
