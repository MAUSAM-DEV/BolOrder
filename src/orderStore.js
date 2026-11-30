export const ORDERS_STORAGE_KEY = 'bolorder.orders.v1';
const legacyLifecycle = { 'In progress': 'Preparing', Ready: 'Ready for Pickup' };
const lifecycleNext = {
  Draft: ['Confirmed', 'Cancelled'],
  Confirmed: ['Preparing', 'Cancelled'],
  Preparing: ['Ready for Pickup', 'Cancelled'],
  'Ready for Pickup': ['Completed', 'Cancelled'],
  Completed: [], Cancelled: [],
};

export function migrateOrder(order, now = new Date().toISOString()) {
  const state = order.lifecycleState || legacyLifecycle[order.status] || order.status || 'Confirmed';
  const createdAt = order.createdAt || now;
  const activity = Array.isArray(order.activity) ? order.activity : [{ type: 'created', at: createdAt, label: 'Order created' }];
  if (!Array.isArray(order.activity)) {
    if (!['Draft', 'Cancelled'].includes(state)) activity.push({ type: 'confirmed', at: createdAt, label: 'Order confirmed' });
    if (['Preparing', 'Ready for Pickup', 'Completed'].includes(state)) activity.push({ type: 'preparing', at: createdAt, label: 'Preparation started' });
    if (['Ready for Pickup', 'Completed'].includes(state)) activity.push({ type: 'ready-for-pickup', at: createdAt, label: 'Ready for pickup' });
    if (state === 'Completed') activity.push({ type: 'completed', at: createdAt, label: 'Order completed' });
    if (state === 'Cancelled') activity.push({ type: 'cancelled', at: createdAt, label: 'Order cancelled' });
  }
  const quantity = Number(order.quantity) || 1;
  const totalPaise = Number.isSafeInteger(order.totalPaise) ? order.totalPaise : Math.round(Number(order.total || 0) * 100);
  return { ...order, lifecycleState: state, activity, createdAt, updatedAt: order.updatedAt || createdAt, productId: order.productId || null, customerId: order.customerId || null, unitPricePaise: Number.isSafeInteger(order.unitPricePaise) ? order.unitPricePaise : (quantity ? Math.round(totalPaise / quantity) : 0), totalPaise };
}

export function transitionOrder(orders, orderId, nextState, now = new Date().toISOString()) {
  const order = orders.find((item) => item.id === orderId);
  if (!order) return { orders, error: 'Order not found.' };
  const current = order.lifecycleState || legacyLifecycle[order.status] || order.status;
  if (!lifecycleNext[current]?.includes(nextState)) return { orders, error: `Cannot move an order from ${current} to ${nextState}.` };
  const event = { type: nextState.toLowerCase().replaceAll(' ', '-'), at: now, label: nextState === 'Preparing' ? 'Preparation started' : nextState === 'Ready for Pickup' ? 'Ready for pickup' : nextState === 'Completed' ? 'Order completed' : nextState === 'Cancelled' ? 'Order cancelled' : 'Order confirmed' };
  return { error: null, orders: orders.map((item) => item.id === orderId ? { ...item, status: nextState, lifecycleState: nextState, updatedAt: now, activity: [...(item.activity || []), event] } : item) };
}
export function validNextStates(order) {
  return [...(lifecycleNext[order.lifecycleState || legacyLifecycle[order.status] || order.status] || [])];
}

export function readOrders(fallback, storageProvider = () => globalThis.localStorage) {
  try {
    const storage = storageProvider();
    const saved = JSON.parse(storage.getItem(ORDERS_STORAGE_KEY));
    return Array.isArray(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

export function readOrdersSafe(fallback, storageProvider = () => globalThis.localStorage) {
  try {
    const storage = storageProvider();
    const raw = storage.getItem(ORDERS_STORAGE_KEY);
    if (raw === null) return { data: fallback, error: null, exists: false };
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved) || saved.some((order) => !order || typeof order !== 'object' || Array.isArray(order) || typeof order.id !== 'string' || typeof order.customer !== 'string' || typeof order.product !== 'string' || typeof order.pickup !== 'string' || typeof order.status !== 'string')) return { data: fallback, error: 'Saved orders are not a valid list. Existing data has been left untouched.', exists: true };
    return { data: saved.map((order) => migrateOrder(order)), error: null, exists: true };
  } catch { return { data: fallback, error: 'Saved orders could not be read. Existing data has been left untouched.', exists: true }; }
}

export function writeOrders(orders, storageProvider = () => globalThis.localStorage) {
  try {
    storageProvider().setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    return true;
  } catch {
    return false;
  }
}

export function validateOrderEdit(form) {
  const errors = {};
  if (!form.customer.trim()) errors.customer = 'Enter the customer’s name.';
  if (!form.product.trim()) errors.product = 'Enter the product or service.';

  const quantity = Number(form.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) errors.quantity = 'Quantity must be a whole number of at least 1.';

  const advance = Number(form.advance);
  if (form.advance.trim() === '' || !Number.isFinite(advance) || advance < 0) errors.advance = 'Enter an advance of zero or more.';

  const dateParts = form.pickup.split('-').map(Number);
  const pickupDate = dateParts.length === 3 ? new Date(dateParts[0], dateParts[1] - 1, dateParts[2]) : null;
  const validPickup = pickupDate && pickupDate.getFullYear() === dateParts[0] && pickupDate.getMonth() === dateParts[1] - 1 && pickupDate.getDate() === dateParts[2];
  if (!validPickup) errors.pickup = 'Choose a valid pickup date.';

  return errors;
}

export function updateOrder(orders, orderId, form) {
  const existing = orders.find((order) => order.id === orderId);
  const editedFields = {
    customer: form.customer.trim(),
    product: form.product.trim(),
    quantity: Number(form.quantity),
    pickup: form.pickup,
    advance: Number(form.advance),
    notes: form.notes.trim(),
  };
  if (existing?.customerId && editedFields.customer !== existing.customer) editedFields.customerId = null;
  if (existing?.productId && editedFields.product !== existing.product) editedFields.productId = null;
  return orders.map((order) => order.id === orderId ? { ...order, ...editedFields } : order);
}
