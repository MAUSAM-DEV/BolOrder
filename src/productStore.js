export const PRODUCTS_STORAGE_KEY = 'bolorder.products.v1';

const normalize = (value) => String(value ?? '').trim().toLocaleLowerCase('en-IN');
const makeId = () => `PR-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`}`;

export function validateProduct(product) {
  const errors = {};
  if (!String(product.name ?? '').trim()) errors.name = 'Enter a product name.';
  if (!String(product.category ?? '').trim()) errors.category = 'Choose or enter a category.';
  const pricePaise = Number(product.pricePaise);
  if (!Number.isSafeInteger(pricePaise) || pricePaise < 0) errors.pricePaise = 'Enter a valid price in rupees and paise.';
  const preparationMinutes = Number(product.preparationMinutes);
  if (!Number.isInteger(preparationMinutes) || preparationMinutes < 0) errors.preparationMinutes = 'Enter preparation time in whole minutes.';
  return errors;
}

export function createProduct(form, now = new Date().toISOString()) {
  const errors = validateProduct(form);
  if (Object.keys(errors).length) return { product: null, errors };
  const aliases = Array.isArray(form.aliases) ? form.aliases : String(form.aliases ?? '').split(',');
  return { errors: {}, product: { id: makeId(), name: String(form.name).trim(), category: String(form.category).trim(), description: String(form.description ?? '').trim(), pricePaise: Number(form.pricePaise), available: Boolean(form.available), preparationMinutes: Number(form.preparationMinutes), aliases: [...new Set(aliases.map((alias) => String(alias).trim()).filter(Boolean))], archived: false, createdAt: now, updatedAt: now } };
}

export function updateProduct(products, id, form, now = new Date().toISOString()) {
  const errors = validateProduct(form);
  if (Object.keys(errors).length) return { products, errors };
  return { errors: {}, products: products.map((product) => product.id === id ? { ...product, name: String(form.name).trim(), category: String(form.category).trim(), description: String(form.description ?? '').trim(), pricePaise: Number(form.pricePaise), available: Boolean(form.available), preparationMinutes: Number(form.preparationMinutes), aliases: [...new Set((Array.isArray(form.aliases) ? form.aliases : String(form.aliases ?? '').split(',')).map((alias) => String(alias).trim()).filter(Boolean))], updatedAt: now } : product) };
}

export function setProductArchived(products, id, archived, now = new Date().toISOString()) {
  return products.map((product) => product.id === id ? { ...product, archived: Boolean(archived), updatedAt: now } : product);
}

export function searchProducts(products, { query = '', category = 'All', includeArchived = false } = {}) {
  const term = normalize(query);
  return products.filter((product) => (includeArchived || !product.archived) && (category === 'All' || product.category === category) && (!term || [product.name, product.category, product.description, ...(product.aliases || [])].some((value) => normalize(value).includes(term))));
}

export function matchProduct(text, products) {
  const query = normalize(text);
  const candidates = products.filter((product) => product.available && !product.archived).map((product) => {
    const terms = [product.name, ...(product.aliases || [])].map(normalize).filter(Boolean);
    const score = Math.max(0, ...terms.map((term) => term === query ? 3 : query.includes(term) || term.includes(query) ? 1 : 0));
    return { product, score };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score);
  if (!candidates.length) return { kind: 'none', product: null, choices: [] };
  const best = candidates[0].score;
  const choices = candidates.filter(({ score }) => score === best).map(({ product }) => product);
  return choices.length === 1 ? { kind: 'matched', product: choices[0], choices } : { kind: 'ambiguous', product: null, choices };
}

export function matchProductFromText(text, products) {
  const transcript = normalize(text);
  const candidates = products.filter((product) => product.available && !product.archived).flatMap((product) => [product.name, ...(product.aliases || [])].map((term) => ({ product, term: normalize(term) })).filter(({ term }) => term && transcript.includes(term)));
  if (!candidates.length) return { kind: 'none', product: null, choices: [] };
  const maxLength = Math.max(...candidates.map(({ term }) => term.length));
  const choices = [...new Map(candidates.filter(({ term }) => term.length === maxLength).map(({ product }) => [product.id, product])).values()];
  return choices.length === 1 ? { kind: 'matched', product: choices[0], choices } : { kind: 'ambiguous', product: null, choices };
}

export function snapshotProduct(product, quantity = 1) {
  return { productId: product?.id || null, productName: product?.name || '', unitPricePaise: Number.isSafeInteger(product?.pricePaise) ? product.pricePaise : null, quantity: Number(quantity) || 1, totalPaise: Number.isSafeInteger(product?.pricePaise) ? product.pricePaise * (Number(quantity) || 1) : null };
}

export function readProducts(storageProvider = () => globalThis.localStorage) {
  try { const raw = storageProvider().getItem(PRODUCTS_STORAGE_KEY); const saved = raw === null ? [] : JSON.parse(raw); const valid = Array.isArray(saved) && saved.every((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.category === 'string' && Number.isSafeInteger(item.pricePaise) && Array.isArray(item.aliases)); return valid ? { data: saved, error: null, exists: raw !== null } : { data: [], error: 'Product data is not a valid list. It has been left untouched.', exists: true }; }
  catch { return { data: [], error: 'Product data could not be read. It has been left untouched.', exists: true }; }
}
export function writeProducts(products, storageProvider = () => globalThis.localStorage) {
  try { storageProvider().setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products)); return true; } catch { return false; }
}
