import assert from 'node:assert/strict';
import test from 'node:test';
import { ORDERS_STORAGE_KEY } from './orderStore.js';
import { defaultProfile, PROFILE_STORAGE_KEY, readProfile, validateProfile, writeProfile } from './profileStore.js';

function memoryStorage(seed = {}) {
  const values = new Map(Object.entries(seed));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('profile validation requires seller, shop, business type, and a supported language', () => {
  assert.deepEqual(validateProfile(defaultProfile), {});
  assert.deepEqual(validateProfile({ sellerName: ' ', shopName: '', businessType: ' ', preferredLanguage: 'fr-FR' }), {
    sellerName: 'Enter your name.',
    shopName: 'Enter your shop or business name.',
    businessType: 'Enter your business type.',
    preferredLanguage: 'Choose English (India) or Hindi.',
  });
});

test('profile settings save and restore independently from order records', () => {
  const existingOrders = JSON.stringify([{ id: 'BO-1047', customer: 'Meera Shah', status: 'Ready' }]);
  const storage = memoryStorage({ [ORDERS_STORAGE_KEY]: existingOrders });
  const updatedProfile = { sellerName: 'Asha Rao', shopName: 'Asha’s Kitchen', businessType: 'Home bakery', preferredLanguage: 'hi-IN' };

  assert.equal(writeProfile(updatedProfile, () => storage), true);
  assert.deepEqual(readProfile(() => storage), updatedProfile);
  assert.equal(storage.getItem(ORDERS_STORAGE_KEY), existingOrders);
  assert.equal(storage.getItem(PROFILE_STORAGE_KEY), JSON.stringify(updatedProfile));
});

test('invalid stored profile data falls back safely', () => {
  const storage = memoryStorage({ [PROFILE_STORAGE_KEY]: '{broken json' });
  assert.deepEqual(readProfile(() => storage), defaultProfile);
  assert.deepEqual(readProfile(() => memoryStorage({ [PROFILE_STORAGE_KEY]: JSON.stringify({ sellerName: 'Asha' }) })), {
    ...defaultProfile,
    sellerName: 'Asha',
  });
});
