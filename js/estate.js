(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MirasEstate = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_AMOUNT = 1e15;
  const bn = (value) => value.toLocaleString('bn-BD', { maximumFractionDigits: 2 });

  function parseAmount(text) {
    const plain = String(text)
      .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
      .replace(/[,\s৳]/g, '');
    if (plain === '') return { value: 0, error: null };
    if (!/^(\d+\.?\d*|\.\d+)$/.test(plain)) return { value: 0, error: 'format' };
    const value = Number(plain);
    if (value > MAX_AMOUNT) return { value: 0, error: 'large' };
    return { value, error: null };
  }

  function inWords(value) {
    if (!value) return '';
    let rest = Math.round(value * 100) / 100;
    const parts = [];
    [[1e7, 'কোটি'], [1e5, 'লাখ'], [1e3, 'হাজার']].forEach(([size, name]) => {
      const count = Math.floor(rest / size);
      if (count) parts.push(bn(count) + ' ' + name);
      rest -= count * size;
    });
    if (rest >= 0.005 || !parts.length) parts.push(bn(rest));
    return parts.join(' ') + ' টাকা';
  }

  function settle(estate) {
    const claims = estate.funeral + estate.debt + estate.other;
    const shortage = Math.max(0, claims - estate.cash);
    const afterDebt = Math.max(0, estate.cash - claims);
    const willPaid = Math.min(estate.will, afterDebt / 3);
    return { shortage, willPaid, willCut: estate.will > willPaid, cash: afterDebt - willPaid };
  }

  return { parseAmount, inWords, settle };
});
