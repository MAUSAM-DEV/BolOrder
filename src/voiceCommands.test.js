import assert from 'node:assert/strict';
import test from 'node:test';
import { getCommandTarget, parseBusinessCommand, routeVoiceTranscript } from './voiceCommands.js';

test('voice assistant identifies read-only queries and mutation drafts', () => {
  assert.deepEqual(parseBusinessCommand("Show today's pickups."), { kind: 'query', query: 'today-pickups' });
  assert.equal(parseBusinessCommand('Show pending payments').query, 'pending-payments');
  assert.equal(parseBusinessCommand('Mark order number five as ready').approvalRequired, true);
  assert.equal(parseBusinessCommand('Rina paid 500 rupees through UPI').amountPaise, 50000);
  assert.equal(parseBusinessCommand('Create a new order for two chocolate cakes').action, 'create-order');
  assert.equal(parseBusinessCommand('Make something happen').kind, 'unknown');
  assert.deepEqual(parseBusinessCommand('Find Rina’s previous orders'), { kind: 'query', query: 'customer-search', customerName: 'Rina' });
  assert.equal(parseBusinessCommand('Rina paid through UPI').amountPaise, null);
});
test('customer searches route to read-only customer lookup with common spoken phrasings', () => {
  const phrases = [
    ['Find Rina', 'Rina'],
    ['Show Rina', 'Rina'],
    ['Find customer Rina', 'Rina'],
    ["Show Rina's previous orders", 'Rina'],
    ['Show previous orders for Rina', 'Rina'],
    ['Search customer Rina', 'Rina'],
    ['Customer history for Rina', 'Rina'],
    ["Fine Rena's previous order", 'Rena'],
  ];
  for (const [transcript, customerName] of phrases) {
    assert.deepEqual(parseBusinessCommand(transcript), { kind: 'query', query: 'customer-search', customerName }, transcript);
    assert.equal(routeVoiceTranscript(transcript, 'order-capture').route, 'customer-search', transcript);
  }
});
test('customer searches never create drafts and uncertain order-capture text asks for clarification', () => {
  assert.notEqual(routeVoiceTranscript("Fine Rena's previous order", 'order-capture').route, 'order-draft');
  assert.equal(routeVoiceTranscript('Fine, the advanced training looks helpful', 'order-capture').route, 'clarify');
  assert.equal(routeVoiceTranscript('Create an order for Rina', 'order-capture').route, 'order-draft');
  assert.equal(routeVoiceTranscript('Show Rina', 'command').route, 'customer-search');
});
test('order voice actions resolve to an existing open order only', () => {
  const orders = [{ id: 'o1', pickup: '2026-12-01', status: 'Confirmed' }, { id: 'o2', pickup: '2026-12-02', status: 'Completed' }, { id: 'o3', pickup: '2026-12-03', status: 'Preparing' }];
  assert.equal(getCommandTarget({ action: 'order-ready', orderOrdinal: 2 }, orders).order.id, 'o3');
  assert.equal(getCommandTarget({ action: 'order-ready', orderOrdinal: 4 }, orders).error, 'That order number is not in the current open order list.');
});
