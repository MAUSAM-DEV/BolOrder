const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export function normalizeWhatsAppPhone(value) {
  const original = String(value ?? '').trim();
  if (!original) return { valid: false, error: 'Add a customer phone number before opening WhatsApp.' };
  const compact = original.replace(/[\s().-]/g, '');
  let e164 = '';
  if (/^\+[1-9]\d{7,14}$/.test(compact)) e164 = compact;
  else if (/^00[1-9]\d{7,14}$/.test(compact)) e164 = `+${compact.slice(2)}`;
  else if (/^[6-9]\d{9}$/.test(compact)) e164 = `+91${compact}`;
  else if (/^0[6-9]\d{9}$/.test(compact)) e164 = `+91${compact.slice(1)}`;
  if (!e164) return { valid: false, error: 'Use a valid 10-digit Indian mobile number or include the international +country code.' };
  return { valid: true, e164, digits: e164.slice(1), error: null };
}

export function createWhatsAppMessage(kind, data) {
  const shop = String(data.shopName || 'Our shop').trim();
  const customer = String(data.customerName || data.order?.customer || 'Customer').trim();
  const order = data.order;
  if (kind === 'contact') return `Hi ${customer}, this is ${shop}.`;
  if (kind === 'payment-reminder') {
    return `Hi ${customer}, a friendly payment reminder from ${shop} for order ${order.id}. Outstanding amount: ${rupees(data.outstandingPaise)}. Please let us know if you have any questions.`;
  }
  if (kind === 'confirmed') {
    return [
      `Hi ${customer}, your order with ${shop} is confirmed.`,
      `Order: ${order.id}`,
      `Product: ${order.quantity} × ${order.product}`,
      `Pickup: ${data.pickupLabel}`,
      `Order total: ${rupees(data.totalPaise)}`,
      `Advance paid: ${rupees(data.paidPaise)}`,
      `Remaining balance: ${rupees(data.outstandingPaise)}`,
      'Thank you!',
    ].join('\n');
  }
  const updates = {
    preparing: `Hi ${customer}, we have started preparing your order ${order.id} with ${shop}. We will let you know when it is ready.`,
    ready: `Hi ${customer}, your order ${order.id} from ${shop} is ready for pickup.`,
    completed: `Hi ${customer}, order ${order.id} from ${shop} is marked complete. Thank you for your order!`,
  };
  return updates[kind] || '';
}

export function buildWhatsAppLink(phone, message) {
  const normalized = normalizeWhatsAppPhone(phone);
  if (!normalized.valid) return { valid: false, error: normalized.error, recipient: null, url: null };
  const body = String(message ?? '');
  if (!body.trim()) return { valid: false, error: 'Add a message before opening WhatsApp.', recipient: normalized.e164, url: null };
  return { valid: true, error: null, recipient: normalized.e164, url: `https://wa.me/${normalized.digits}?text=${encodeURIComponent(body)}` };
}
