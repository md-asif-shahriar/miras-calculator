const test = require('node:test');
const assert = require('node:assert/strict');
const { parseAmount, inWords, settle } = require('../js/estate.js');

const estate = (values) => ({ cash: 0, land: 0, funeral: 0, debt: 0, other: 0, will: 0, ...values });

test('amounts are read from Bangla and English digits', () => {
  assert.deepEqual(parseAmount('২৪,০০,০০০'), { value: 2400000, error: null });
  assert.deepEqual(parseAmount(' ৳ 1,250.50 '), { value: 1250.5, error: null });
  assert.deepEqual(parseAmount('.৫'), { value: 0.5, error: null });
  assert.deepEqual(parseAmount(''), { value: 0, error: null });
});

test('bad amounts are reported', () => {
  ['12abc', '-5', '1.2.3', '২৪ লাখ', '.', '1e5'].forEach((text) => {
    assert.equal(parseAmount(text).error, 'format', text);
  });
  assert.equal(parseAmount('9'.repeat(20)).error, 'large');
});

test('amounts are written in words', () => {
  assert.equal(inWords(0), '');
  assert.equal(inWords(2400000), '২৪ লাখ টাকা');
  assert.equal(inWords(12345678), '১ কোটি ২৩ লাখ ৪৫ হাজার ৬৭৮ টাকা');
  assert.equal(inWords(1000.5), '১ হাজার ০.৫ টাকা');
  assert.equal(inWords(99999.999), '১ লাখ টাকা');
});

test('debts come before the will and the will stops at one third', () => {
  assert.deepEqual(settle(estate({ cash: 1000, funeral: 50, debt: 50, will: 600 })),
    { shortage: 0, willPaid: 300, willCut: true, cash: 600 });
  assert.deepEqual(settle(estate({ cash: 900, will: 300 })),
    { shortage: 0, willPaid: 300, willCut: false, cash: 600 });
});

test('other expenses come out before the will', () => {
  assert.deepEqual(settle(estate({ cash: 1000, debt: 50, other: 50, will: 600 })),
    { shortage: 0, willPaid: 300, willCut: true, cash: 600 });
});

test('debts larger than cash leave a shortage', () => {
  assert.deepEqual(settle(estate({ cash: 100, debt: 150, will: 10 })),
    { shortage: 50, willPaid: 0, willCut: true, cash: 0 });
});
