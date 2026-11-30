import assert from 'node:assert/strict';
import test from 'node:test';
import { createProduct, matchProduct, matchProductFromText, searchProducts, setProductArchived, snapshotProduct, updateProduct } from './productStore.js';

const form = { name: 'Chocolate cake', category: 'Cakes', description: '', pricePaise: 125050, available: true, preparationMinutes: 90, aliases: 'choco cake, chocolate cakes' };
test('product creation validates and creates stable catalog data with timestamps and aliases', () => {
  const { product, errors } = createProduct(form, '2026-11-30T00:00:00.000Z');
  assert.deepEqual(errors, {}); assert.match(product.id, /^PR-/); assert.equal(product.pricePaise, 125050); assert.deepEqual(product.aliases, ['choco cake', 'chocolate cakes']); assert.equal(product.createdAt, product.updatedAt);
  assert.equal(createProduct({ ...form, name: '', pricePaise: -1 }).errors.name, 'Enter a product name.');
});
test('catalogue supports editing, archive/restore, search, and category filtering', () => {
  const { product } = createProduct(form); const edited = updateProduct([product], product.id, { ...form, pricePaise: 150000 });
  assert.equal(edited.products[0].pricePaise, 150000); assert.equal(edited.products[0].id, product.id);
  assert.equal(searchProducts(edited.products, { query: 'choco' }).length, 1);
  assert.equal(searchProducts(edited.products, { category: 'Tailoring' }).length, 0);
  const archived = setProductArchived(edited.products, product.id, true); assert.equal(searchProducts(archived).length, 0); assert.equal(searchProducts(archived, { includeArchived: true }).length, 1);
  assert.equal(setProductArchived(archived, product.id, false)[0].archived, false);
});
test('catalogue matching detects unique, ambiguous, and missing products without inventing a price', () => {
  const a = { id: 'a', name: 'Chocolate cake', aliases: ['choco'], pricePaise: 50000, available: true };
  const b = { id: 'b', name: 'Chocolate cupcake', aliases: ['choco'], pricePaise: 12000, available: true };
  assert.equal(matchProduct('Chocolate cake', [a, b]).product.id, 'a');
  assert.equal(matchProduct('choco', [a, b]).kind, 'ambiguous');
  assert.equal(matchProductFromText('two chocolate cakes for Rina', [a]).product.id, 'a');
  assert.equal(matchProduct('unknown', [a]).kind, 'none');
  const snapshot = snapshotProduct(a, 2); assert.equal(snapshot.totalPaise, 100000); assert.equal(snapshotProduct(null, 2).totalPaise, null);
});
