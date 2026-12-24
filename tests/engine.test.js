const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate, add, frac, cmp, KEYS } = require('../js/engine.js');

function shares(family) {
  const result = calculate(family);
  const out = {};
  result.heirs.forEach((heir) => { out[heir.key] = heir.each.n + '/' + heir.each.d; });
  if (result.unassigned.n) out.unassigned = result.unassigned.n + '/' + result.unassigned.d;
  return out;
}

const cases = [
  ['5 sons, 1 daughter', { sons: 5, daughters: 1 }, { sons: '2/11', daughters: '1/11' }],
  ['wife, 5 sons, 1 daughter', { wives: 1, sons: 5, daughters: 1 }, { wives: '1/8', sons: '7/44', daughters: '7/88' }],
  ['husband, 5 sons, 1 daughter', { husband: 1, sons: 5, daughters: 1 }, { husband: '1/4', sons: '3/22', daughters: '3/44' }],
  ['two wives, 6 sons, 2 daughters', { wives: 2, sons: 6, daughters: 2 }, { wives: '1/16', sons: '1/8', daughters: '1/16' }],
  ['wife, 3 daughters, brother', { wives: 1, daughters: 3, fullBrothers: 1 }, { wives: '1/8', daughters: '2/9', fullBrothers: '5/24' }],
  ['wife, 2 daughters, father, brother', { wives: 1, daughters: 2, father: 1, fullBrothers: 1 }, { wives: '1/8', daughters: '1/3', father: '5/24' }],
  ['parents only', { father: 1, mother: 1 }, { father: '2/3', mother: '1/3' }],
  ['parents with two brothers', { father: 1, mother: 1, fullBrothers: 2 }, { father: '5/6', mother: '1/6' }],
  ['wife and parents', { wives: 1, father: 1, mother: 1 }, { wives: '1/4', father: '1/2', mother: '1/4' }],
  ['husband and parents', { husband: 1, father: 1, mother: 1 }, { husband: '1/2', father: '1/3', mother: '1/6' }],
  ['husband, mother, grandfather', { husband: 1, mother: 1, grandfather: 1 }, { husband: '1/2', mother: '1/3', grandfather: '1/6' }],
  ['wife, brother, sister', { wives: 1, fullBrothers: 1, fullSisters: 1 }, { wives: '1/4', fullBrothers: '1/2', fullSisters: '1/4' }],
  ['awl of 27', { wives: 1, father: 1, mother: 1, daughters: 2 }, { wives: '1/9', father: '4/27', mother: '4/27', daughters: '8/27' }],
  ['awl of 7', { husband: 1, fullSisters: 2 }, { husband: '3/7', fullSisters: '2/7' }],
  ['radd mother and daughter', { mother: 1, daughters: 1 }, { mother: '1/4', daughters: '3/4' }],
  ['radd with wife', { wives: 1, mother: 1, daughters: 1 }, { wives: '1/8', mother: '7/32', daughters: '21/32' }],
  ['single daughter', { daughters: 1 }, { daughters: '1/1' }],
  ['daughter, granddaughter, sister', { daughters: 1, granddaughters: 1, fullSisters: 1 }, { daughters: '1/2', granddaughters: '1/6', fullSisters: '1/3' }],
  ['two daughters, grandson, granddaughter', { daughters: 2, grandsons: 1, granddaughters: 1 }, { daughters: '1/3', grandsons: '2/9', granddaughters: '1/9' }],
  ['son blocks grandson', { sons: 1, grandsons: 2 }, { sons: '1/1' }],
  ['full brother excluded by full estate', { husband: 1, mother: 1, maternalSiblings: 2, fullBrothers: 1 }, { husband: '1/2', mother: '1/6', maternalSiblings: '1/6', fullBrothers: '0/1' }],
  ['both grandmothers with son', { paternalGrandmother: 1, maternalGrandmother: 1, sons: 1 }, { paternalGrandmother: '1/12', maternalGrandmother: '1/12', sons: '5/6' }],
  ['father leaves maternal grandmother', { father: 1, paternalGrandmother: 1, maternalGrandmother: 1 }, { father: '5/6', maternalGrandmother: '1/6' }],
  ['full sister and paternal sister with uncle', { fullSisters: 1, paternalSisters: 1, fullUncles: 1 }, { fullSisters: '1/2', paternalSisters: '1/6', fullUncles: '1/3' }],
  ['grandfather blocks brothers', { grandfather: 1, fullBrothers: 2 }, { grandfather: '1/1' }],
  ['wife only', { wives: 1 }, { wives: '1/4', unassigned: '3/4' }]
];

cases.forEach(([name, family, expected]) => {
  test(name, () => assert.deepEqual(shares(family), expected));
});

test('shares always add up and nobody present is lost', () => {
  let seed = 7;
  const random = (max) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * (max + 1));
  };
  const single = new Set(['husband', 'father', 'mother', 'grandfather', 'paternalGrandmother', 'maternalGrandmother']);
  for (let i = 0; i < 20000; i += 1) {
    const family = {};
    KEYS.forEach((key) => { family[key] = random(2) ? 0 : random(single.has(key) ? 1 : 4); });
    if (family.husband) family.wives = 0;
    if (!KEYS.some((key) => family[key])) continue;
    const result = calculate(family);
    const total = result.heirs.reduce((sum, heir) => add(sum, heir.share), result.unassigned);
    const label = JSON.stringify(family);
    assert.equal(cmp(total, frac(1)), 0, label);
    result.heirs.forEach((heir) => assert.ok(heir.share.n >= 0n, label));
    const seen = [...result.heirs, ...result.blocked].map((item) => item.key).sort();
    assert.deepEqual(seen, KEYS.filter((key) => family[key]).sort(), label);
  }
});

test('invalid input is rejected', () => {
  assert.throws(() => calculate({ wives: 5 }));
  assert.throws(() => calculate({ sons: -1 }));
  assert.throws(() => calculate({ husband: 1, wives: 1 }));
});
