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
export function matchCustomers(customers, query = '', { includeArchived = false } = {}) {
  const term = norm(query);
  if (!term) return [];
  return customers.filter((customer) => (includeArchived || !customer.archived) && (norm(customer.name).includes(term) || term.includes(norm(customer.name))));
}
function editDistanceAtMostOne(left, right) {
  if (Math.abs(left.length - right.length) > 1) return false;
  let i = 0; let j = 0; let edits = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) { i += 1; j += 1; continue; }
    edits += 1;
    if (edits > 1) return false;
    if (left.length > right.length) i += 1;
    else if (right.length > left.length) j += 1;
    else { i += 1; j += 1; }
  }
  return edits + Number(i < left.length || j < right.length) <= 1;
}
export function findCustomerCandidates(customers, query) {
  const direct = matchCustomers(customers, query, { includeArchived: true });
  if (direct.length) return direct;
  const token = norm(query).split(' ')[0];
  if (token.length < 4) return [];
  return customers.filter((customer) => {
    const firstName = norm(customer.name).split(' ')[0];
    return firstName.length >= 4 && editDistanceAtMostOne(token, firstName);
  });
}
export function setCustomerArchived(customers, id, archived, now = new Date().toISOString()) {
  const nextArchived = Boolean(archived);
  return customers.map((customer) => customer.id === id ? (Boolean(customer.archived) === nextArchived ? customer : { ...customer, archived: nextArchived, updatedAt: now }) : customer);
}
export function customerTransactionSummary(customer, orders, payments) {
  const linkedOrders = orders.filter((order) => order.customerId === customer.id || norm(order.customer) === norm(customer.name));
  const orderIds = new Set(linkedOrders.map((order) => order.id));
  const linkedPayments = payments.filter((payment) => payment.customerId === customer.id || orderIds.has(payment.orderId));
  return { linkedOrders, linkedPayments, canDelete: linkedOrders.length === 0 && linkedPayments.length === 0 };
}
export function deleteCustomer(customers, id, orders, payments) {
  const customer = customers.find((item) => item.id === id);
  if (!customer) return { customers, deleted: null, error: 'Customer was not found.' };
  const history = customerTransactionSummary(customer, orders, payments);
  if (!history.canDelete) return { customers, deleted: null, error: 'This customer has linked orders or payments. Archive the record to preserve its history.' };
  return { customers: customers.filter((item) => item.id !== id), deleted: customer, error: null };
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
