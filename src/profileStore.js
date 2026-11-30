export const PROFILE_STORAGE_KEY = 'bolorder.profile.v1';

export const defaultProfile = {
  sellerName: 'Meera Shah',
  shopName: 'Meera’s Studio',
  businessType: 'Home bakery',
  preferredLanguage: 'en-IN',
};

const languages = new Set(['en-IN', 'hi-IN']);

export function readProfile(storageProvider = () => globalThis.localStorage) {
  try {
    const stored = JSON.parse(storageProvider().getItem(PROFILE_STORAGE_KEY));
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return { ...defaultProfile };
    return {
      sellerName: typeof stored.sellerName === 'string' ? stored.sellerName : defaultProfile.sellerName,
      shopName: typeof stored.shopName === 'string' ? stored.shopName : defaultProfile.shopName,
      businessType: typeof stored.businessType === 'string' ? stored.businessType : defaultProfile.businessType,
      preferredLanguage: languages.has(stored.preferredLanguage) ? stored.preferredLanguage : defaultProfile.preferredLanguage,
    };
  } catch {
    return { ...defaultProfile };
  }
}

export function readProfileSafe(storageProvider = () => globalThis.localStorage) {
  try {
    const raw = storageProvider().getItem(PROFILE_STORAGE_KEY);
    if (raw === null) return { data: { ...defaultProfile }, error: null };
    const stored = JSON.parse(raw);
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return { data: { ...defaultProfile }, error: 'Profile settings are malformed. Existing data has been left untouched.' };
    if (typeof stored.sellerName !== 'string' || typeof stored.shopName !== 'string' || typeof stored.businessType !== 'string' || !languages.has(stored.preferredLanguage)) return { data: readProfile(storageProvider), error: 'Profile settings are incomplete. Existing data has been left untouched.' };
    return { data: readProfile(storageProvider), error: null };
  } catch { return { data: { ...defaultProfile }, error: 'Profile settings could not be read. Existing data has been left untouched.' }; }
}

export function writeProfile(profile, storageProvider = () => globalThis.localStorage) {
  try {
    storageProvider().setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

export function validateProfile(profile) {
  const errors = {};
  if (!profile.sellerName.trim()) errors.sellerName = 'Enter your name.';
  if (!profile.shopName.trim()) errors.shopName = 'Enter your shop or business name.';
  if (!profile.businessType.trim()) errors.businessType = 'Enter your business type.';
  if (!languages.has(profile.preferredLanguage)) errors.preferredLanguage = 'Choose English (India) or Hindi.';
  return errors;
}
