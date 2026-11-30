import assert from 'node:assert/strict';
import test from 'node:test';
import { extractAdvancePayment } from './advanceParser.js';

test('extracts common advance and deposit phrasing without changing transcript text', () => {
  const cases = [
    ['advance 500 rupees', 500],
    ['advance payment 500 rupees', 500],
    ['advanced payment of 500 rupees', 500],
    ['500 rupees advance', 500],
    ['advance of ₹500', 500],
    ['deposit of 500 rupees', 500],
    ['Create an order for Rina two chocolate cakes pick up on Saturday advanced payment of 500 rupees.', 500],
  ];
  for (const [transcript, amountRupees] of cases) assert.deepEqual(extractAdvancePayment(transcript), { mentioned: true, amountRupees }, transcript);
});

test('extracts supported numeric-word advance amounts', () => {
  const cases = [
    ['advance payment five hundred rupees', 500],
    ['advance of one thousand rupees', 1000],
    ['deposit fifteen hundred rupees', 1500],
    ['two thousand rupees advance', 2000],
  ];
  for (const [transcript, amountRupees] of cases) assert.equal(extractAdvancePayment(transcript).amountRupees, amountRupees, transcript);
});

test('flags explicit but unrecognised advance amounts and ignores unrelated advanced wording', () => {
  assert.deepEqual(extractAdvancePayment('advanced payment of five million rupees'), { mentioned: true, amountRupees: null });
  assert.deepEqual(extractAdvancePayment('The advanced chocolate decoration looks nice.'), { mentioned: false, amountRupees: null });
  assert.deepEqual(extractAdvancePayment('The advanced payment terminal is not part of this order.'), { mentioned: true, amountRupees: null });
});
