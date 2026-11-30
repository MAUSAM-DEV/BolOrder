import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWhatsAppLink, createWhatsAppMessage, normalizeWhatsAppPhone } from './whatsapp.js';

const order = { id: 'BO-1048', customer: 'Rina & Co', product: 'Chocolate cake', quantity: 2 };

test('formats Indian and international WhatsApp phone numbers without guessing ambiguous codes', () => {
  assert.equal(normalizeWhatsAppPhone('98765 43210').e164, '+919876543210');
  assert.equal(normalizeWhatsAppPhone('+44 (20) 7946-0958').e164, '+442079460958');
  assert.equal(normalizeWhatsAppPhone('0091 98765 43210').e164, '+919876543210');
  assert.equal(normalizeWhatsAppPhone('987654321').valid, false);
  assert.equal(normalizeWhatsAppPhone('020 7946 0958').valid, false);
  assert.equal(normalizeWhatsAppPhone('919876543210').valid, false);
  assert.equal(normalizeWhatsAppPhone('').valid, false);
});

test('order confirmation message includes shop, order, quantity, pickup and paise-derived amounts', () => {
  const message = createWhatsAppMessage('confirmed', {
    shopName: 'Meera & Sons', customerName: 'Rina', order,
    pickupLabel: 'Sat, 5 Dec', totalPaise: 130000, paidPaise: 50000, outstandingPaise: 80000,
  });
  assert.match(message, /Meera & Sons/);
  assert.match(message, /BO-1048/);
  assert.match(message, /2 × Chocolate cake/);
  assert.match(message, /₹1,300/);
  assert.match(message, /₹500/);
  assert.match(message, /₹800/);
  assert.match(message, /Sat, 5 Dec/);
});

test('status and payment reminder message templates include only customer-facing order information', () => {
  for (const kind of ['preparing', 'ready', 'completed']) {
    const message = createWhatsAppMessage(kind, { shopName: 'Meera Studio', customerName: 'Rina', order });
    assert.match(message, /BO-1048/);
    assert.doesNotMatch(message, /private note/i);
    assert.equal(buildWhatsAppLink('+91 98765 43210', message).valid, true);
  }
  const reminder = createWhatsAppMessage('payment-reminder', { shopName: 'Meera Studio', customerName: 'Rina', order, outstandingPaise: 37550 });
  assert.match(reminder, /₹375.5/);
  assert.match(reminder, /Meera Studio/);
  assert.equal(buildWhatsAppLink('+91 98765 43210', reminder).valid, true);
  assert.equal(buildWhatsAppLink('+91 98765 43210', createWhatsAppMessage('contact', { shopName: 'Meera Studio', customerName: 'Rina' })).valid, true);
});

test('WhatsApp link uses international digits and safely URL-encodes edited message text', () => {
  const message = 'Hi Rina & Co! Cakes: 2 × ₹650\nPickup: Sat, 5 Dec';
  const result = buildWhatsAppLink('9876543210', message);
  assert.equal(result.recipient, '+919876543210');
  assert.equal(result.url, `https://wa.me/919876543210?text=${encodeURIComponent(message)}`);
  assert.equal(buildWhatsAppLink('bad', message).valid, false);
  assert.equal(buildWhatsAppLink('+919876543210', '  ').valid, false);
});
