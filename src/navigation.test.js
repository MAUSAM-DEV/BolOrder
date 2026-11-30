import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspaceNavigation, filterOrdersForWorkspace, normalizeWorkspace, workspaceFromLocation, workspaceHash } from './navigation.js';

function fakeWindow(initialHash = '#/overview') {
  const listeners = new Map();
  const entries = [{ hash: initialHash, state: null }]; let index = 0;
  const location = { pathname: '/', search: '', get hash() { return entries[index].hash; } };
  const history = {
    pushState(state, _title, url) { entries.splice(index + 1); entries.push({ hash: url.slice(url.indexOf('#')), state }); index += 1; },
    back() { if (index > 0) { index -= 1; listeners.get('popstate')?.(); } },
    forward() { if (index < entries.length - 1) { index += 1; listeners.get('popstate')?.(); } },
  };
  return { location, history, addEventListener(name, callback) { listeners.set(name, callback); }, removeEventListener(name) { listeners.delete(name); } };
}

test('KPI destinations map to real orders and payment filters', () => {
  assert.deepEqual(normalizeWorkspace('Orders', 'Today'), { page: 'Orders', filter: 'Today' });
  assert.deepEqual(normalizeWorkspace('Orders', 'Upcoming'), { page: 'Orders', filter: 'Upcoming' });
  assert.deepEqual(normalizeWorkspace('Orders', 'Preparing'), { page: 'Orders', filter: 'Preparing' });
  assert.deepEqual(normalizeWorkspace('Payments', 'Unpaid'), { page: 'Payments', filter: 'Unpaid' });
  assert.deepEqual(normalizeWorkspace('Orders', 'Completed'), { page: 'Orders', filter: 'Completed' });
});

test('workspace history supports Back, Forward, breadcrumb destinations, and filter preservation', () => {
  const browser = fakeWindow(); const changes = [];
  const navigation = createWorkspaceNavigation(browser, (route) => changes.push(route));
  navigation.navigate('Orders', 'Today');
  navigation.navigate('Customers');
  navigation.navigate('Catalogue');
  browser.history.back();
  assert.deepEqual(changes.at(-1), { page: 'Customers', filter: 'Customers' });
  browser.history.back();
  assert.deepEqual(changes.at(-1), { page: 'Orders', filter: 'Today' });
  browser.history.forward();
  assert.deepEqual(changes.at(-1), { page: 'Customers', filter: 'Customers' });
  navigation.navigate('Payments', 'Unpaid');
  navigation.navigate('Orders', 'Completed');
  browser.history.back();
  assert.deepEqual(changes.at(-1), { page: 'Payments', filter: 'Unpaid' });
  navigation.navigate('Overview');
  assert.deepEqual(changes.at(-1), { page: 'Overview', filter: 'Overview' });
  navigation.navigate('Orders', 'Today');
  navigation.navigate('Overview');
  assert.deepEqual(changes.at(-1), { page: 'Overview', filter: 'Overview' });
  navigation.dispose();
});

test('workspace URLs support direct loading and refresh with filters', () => {
  const hash = workspaceHash({ page: 'Orders', filter: 'Preparing' });
  assert.equal(hash, '#/orders?filter=Preparing');
  assert.deepEqual(workspaceFromLocation({ hash }), { page: 'Orders', filter: 'Preparing' });
  assert.deepEqual(workspaceFromLocation({ hash: '#/payments?filter=Unpaid' }), { page: 'Payments', filter: 'Unpaid' });
  assert.deepEqual(workspaceFromLocation({ hash: '#/voice-assistant' }), { page: 'Voice Assistant', filter: 'Voice Assistant' });
  assert.deepEqual(workspaceFromLocation({ hash: '' }), { page: 'Overview', filter: 'Overview' });
});

test('order workspace filters return the saved records for each KPI destination', () => {
  const orders = [
    { id: 'today', pickup: '2026-11-30', status: 'Confirmed' },
    { id: 'soon', pickup: '2026-12-02', status: 'Confirmed' },
    { id: 'making', pickup: '2026-11-28', lifecycleState: 'Preparing' },
    { id: 'done', pickup: '2026-11-25', lifecycleState: 'Completed' },
    { id: 'unpaid', pickup: '2026-12-03', status: 'Confirmed', unpaid: true },
  ];
  const outstanding = (order) => Boolean(order.unpaid);
  assert.deepEqual(filterOrdersForWorkspace(orders, 'Today', '2026-11-30', outstanding).map((order) => order.id), ['today']);
  assert.deepEqual(filterOrdersForWorkspace(orders, 'Upcoming', '2026-11-30', outstanding).map((order) => order.id), ['soon', 'unpaid']);
  assert.deepEqual(filterOrdersForWorkspace(orders, 'Preparing', '2026-11-30', outstanding).map((order) => order.id), ['making']);
  assert.deepEqual(filterOrdersForWorkspace(orders, 'Completed', '2026-11-30', outstanding).map((order) => order.id), ['done']);
  assert.deepEqual(filterOrdersForWorkspace(orders, 'Unpaid', '2026-11-30', outstanding).map((order) => order.id), ['unpaid']);
});
