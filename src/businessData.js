import { readOrdersSafe, migrateOrder } from './orderStore.js';
import { readProfileSafe } from './profileStore.js';
import { readProducts } from './productStore.js';
import { readCustomers } from './customerStore.js';
import { migrateLegacyAdvances, readPayments } from './paymentStore.js';

export const DATA_VERSION_KEY = 'bolorder.schema.version';
export const DATA_SCHEMA_VERSION = 2;

export function writeDataSchemaVersion(storageProvider = () => globalThis.localStorage) {
  try { storageProvider().setItem(DATA_VERSION_KEY, String(DATA_SCHEMA_VERSION)); return true; } catch { return false; }
}

export function loadBusinessData(initialOrders, { storageProvider = () => globalThis.localStorage, initialProducts = [], initialCustomers = [] } = {}) {
  const orders = readOrdersSafe(initialOrders, storageProvider);
  const profile = readProfileSafe(storageProvider);
  const products = readProducts(storageProvider);
  const customers = readCustomers(storageProvider);
  const payments = readPayments(storageProvider);
  const errors = [orders, profile, products, customers, payments].map((value) => value.error).filter(Boolean);
  try {
    const rawVersion = storageProvider().getItem(DATA_VERSION_KEY);
    if (rawVersion !== null && (!/^\d+$/.test(rawVersion) || Number(rawVersion) > DATA_SCHEMA_VERSION)) errors.push('This browser contains a newer or unreadable BolOrder data version. Existing data has been left untouched.');
  } catch { errors.push('The local business data could not be accessed. Existing data has been left untouched.'); }
  const migratedOrders = errors.length ? orders.data : orders.data.map((order) => migrateOrder(order));
  const migratedPayments = errors.length ? payments.data : migrateLegacyAdvances(migratedOrders, payments.data);
  const legacyByOrder = new Map(migratedPayments.filter((payment) => payment.legacy).map((payment) => [payment.orderId, payment]));
  const ordersWithPaymentHistory = errors.length ? migratedOrders : migratedOrders.map((order) => {
    const payment = legacyByOrder.get(order.id);
    if (!payment || order.activity?.some((event) => event.paymentId === payment.id)) return order;
    return { ...order, activity: [...(order.activity || []), { type: 'payment-received', paymentId: payment.id, at: payment.createdAt, label: `Advance migrated: ₹${(payment.amountPaise / 100).toLocaleString('en-IN')}` }] };
  });
  return { orders: ordersWithPaymentHistory, profile: profile.data, products: products.exists ? products.data : initialProducts, customers: customers.exists ? customers.data : initialCustomers, payments: migratedPayments, storageError: errors[0] || null, storageErrors: errors };
}
