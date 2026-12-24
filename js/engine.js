(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MirasEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function gcd(a, b) {
    while (b) {
      [a, b] = [b, a % b];
    }
    return a < 0n ? -a : a;
  }

  function frac(n, d = 1) {
    const num = BigInt(n);
    const den = BigInt(d);
    const g = gcd(num, den) || 1n;
    return { n: num / g, d: den / g };
  }

  const ZERO = frac(0);
  const ONE = frac(1);
  const add = (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
  const sub = (a, b) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
  const mul = (a, b) => frac(a.n * b.n, a.d * b.d);
  const div = (a, b) => frac(a.n * b.d, a.d * b.n);
  const cmp = (a, b) => {
    const diff = a.n * b.d - b.n * a.d;
    return diff < 0n ? -1 : diff > 0n ? 1 : 0;
  };
  const toNumber = (f) => Number(f.n) / Number(f.d);

  const KEYS = [
    'husband', 'wives', 'father', 'mother', 'sons', 'daughters',
    'grandsons', 'granddaughters', 'grandfather', 'paternalGrandmother',
    'maternalGrandmother', 'fullBrothers', 'fullSisters', 'paternalBrothers',
    'paternalSisters', 'maternalSiblings', 'fullNephews', 'paternalNephews',
    'fullUncles', 'paternalUncles', 'fullCousins', 'paternalCousins'
  ];

  const DISTANT = [
    'fullNephews', 'paternalNephews', 'fullUncles',
    'paternalUncles', 'fullCousins', 'paternalCousins'
  ];

  function normalize(input) {
    const family = {};
    KEYS.forEach((key) => {
      const value = Number(input[key] || 0);
      if (!Number.isInteger(value) || value < 0) {
        throw new RangeError('Invalid count for ' + key);
      }
      family[key] = value;
    });
    if (family.husband && family.wives) {
      throw new RangeError('Husband and wives cannot both be present');
    }
    if (family.wives > 4) {
      throw new RangeError('At most four wives are allowed');
    }
    ['husband', 'father', 'mother', 'grandfather', 'paternalGrandmother', 'maternalGrandmother']
      .forEach((key) => {
        if (family[key] > 1) {
          throw new RangeError('At most one ' + key + ' is allowed');
        }
      });
    return family;
  }

  function calculate(input) {
    const f = normalize(input);
    const heirs = new Map();
    const blocked = [];

    const firstPresent = (keys) => keys.find((key) => f[key] > 0);
    const block = (key, by) => {
      if (f[key]) blocked.push({ key, count: f[key], by });
    };
    const fix = (key, share, code) => {
      heirs.set(key, { key, count: f[key], fixed: share, residue: ZERO, share, code });
    };

    const hasSonLine = f.sons > 0 || f.grandsons > 0;
    const hasDaughterLine = f.daughters > 0 || f.granddaughters > 0;
    const hasDescendant = hasSonLine || hasDaughterLine;
    const spouse = f.husband || f.wives;
    const siblingCount = f.fullBrothers + f.fullSisters + f.paternalBrothers +
      f.paternalSisters + f.maternalSiblings;

    if (f.husband) {
      fix('husband', hasDescendant ? frac(1, 4) : frac(1, 2), hasDescendant ? 'spouseWithChild' : 'spouseNoChild');
    }
    if (f.wives) {
      fix('wives', hasDescendant ? frac(1, 8) : frac(1, 4), hasDescendant ? 'spouseWithChild' : 'spouseNoChild');
    }

    if (f.mother) {
      if (hasDescendant) {
        fix('mother', frac(1, 6), 'motherWithChild');
      } else if (siblingCount >= 2) {
        fix('mother', frac(1, 6), 'motherWithSiblings');
      } else if (f.father && spouse) {
        const spouseShare = heirs.get(f.husband ? 'husband' : 'wives').share;
        fix('mother', mul(frac(1, 3), sub(ONE, spouseShare)), 'motherThirdOfRest');
      } else {
        fix('mother', frac(1, 3), 'motherNoChild');
      }
    }

    const paternalGrandmotherBlocker = firstPresent(['mother', 'father']);
    const grandmothers = [];
    if (f.paternalGrandmother) {
      if (paternalGrandmotherBlocker) block('paternalGrandmother', paternalGrandmotherBlocker);
      else grandmothers.push('paternalGrandmother');
    }
    if (f.maternalGrandmother) {
      if (f.mother) block('maternalGrandmother', 'mother');
      else grandmothers.push('maternalGrandmother');
    }
    grandmothers.forEach((key) => {
      fix(key, frac(1, 6 * grandmothers.length), grandmothers.length > 1 ? 'grandmothersShared' : 'grandmother');
    });

    if (f.father && f.grandfather) block('grandfather', 'father');
    const forefather = firstPresent(['father', 'grandfather']);
    if (forefather && hasDescendant) {
      fix(forefather, frac(1, 6), hasSonLine ? 'fatherWithSon' : 'fatherWithDaughter');
    }

    if (f.daughters && !f.sons) {
      fix('daughters', f.daughters === 1 ? frac(1, 2) : frac(2, 3), f.daughters === 1 ? 'oneDaughter' : 'manyDaughters');
    }

    if (f.sons) {
      block('grandsons', 'sons');
      block('granddaughters', 'sons');
    } else if (f.granddaughters && !f.grandsons) {
      if (f.daughters >= 2) {
        block('granddaughters', 'daughters');
      } else if (f.daughters === 1) {
        fix('granddaughters', frac(1, 6), 'granddaughterCompletes');
      } else {
        fix('granddaughters', f.granddaughters === 1 ? frac(1, 2) : frac(2, 3),
          f.granddaughters === 1 ? 'oneGranddaughter' : 'manyGranddaughters');
      }
    }

    const maternalBlocker = firstPresent(['sons', 'daughters', 'grandsons', 'granddaughters', 'father', 'grandfather']);
    if (f.maternalSiblings) {
      if (maternalBlocker) block('maternalSiblings', maternalBlocker);
      else {
        fix('maternalSiblings', f.maternalSiblings === 1 ? frac(1, 6) : frac(1, 3),
          f.maternalSiblings === 1 ? 'oneMaternal' : 'manyMaternal');
      }
    }

    const siblingBlocker = firstPresent(['sons', 'grandsons', 'father', 'grandfather']);
    const fullSistersResidue = f.fullSisters > 0 && !f.fullBrothers && !siblingBlocker && hasDaughterLine;
    if (siblingBlocker) {
      block('fullBrothers', siblingBlocker);
      block('fullSisters', siblingBlocker);
    } else if (f.fullSisters && !f.fullBrothers && !hasDaughterLine) {
      fix('fullSisters', f.fullSisters === 1 ? frac(1, 2) : frac(2, 3), f.fullSisters === 1 ? 'oneSister' : 'manySisters');
    }

    const paternalBlocker = siblingBlocker || (f.fullBrothers ? 'fullBrothers' : fullSistersResidue ? 'fullSisters' : undefined);
    const paternalSistersResidue = f.paternalSisters > 0 && !f.paternalBrothers && !paternalBlocker && hasDaughterLine;
    if (paternalBlocker) {
      block('paternalBrothers', paternalBlocker);
      block('paternalSisters', paternalBlocker);
    } else if (f.paternalSisters && !f.paternalBrothers && !hasDaughterLine) {
      if (f.fullSisters >= 2) block('paternalSisters', 'fullSisters');
      else if (f.fullSisters === 1) fix('paternalSisters', frac(1, 6), 'paternalSisterCompletes');
      else {
        fix('paternalSisters', f.paternalSisters === 1 ? frac(1, 2) : frac(2, 3),
          f.paternalSisters === 1 ? 'oneSister' : 'manySisters');
      }
    }

    let residuary = null;
    if (f.sons) residuary = { male: 'sons', female: 'daughters', code: 'children' };
    else if (f.grandsons) residuary = { male: 'grandsons', female: 'granddaughters', code: 'grandchildren' };
    else if (forefather) residuary = { male: forefather, code: 'forefather' };
    else if (f.fullBrothers) residuary = { male: 'fullBrothers', female: 'fullSisters', code: 'siblings' };
    else if (fullSistersResidue) residuary = { male: 'fullSisters', code: 'sistersWithDaughters' };
    else if (f.paternalBrothers) residuary = { male: 'paternalBrothers', female: 'paternalSisters', code: 'siblings' };
    else if (paternalSistersResidue) residuary = { male: 'paternalSisters', code: 'sistersWithDaughters' };
    else {
      const distant = firstPresent(DISTANT);
      if (distant) residuary = { male: distant, code: 'distant' };
    }

    DISTANT.forEach((key) => {
      if (f[key] && residuary && residuary.male !== key) block(key, residuary.male);
    });

    let fixedSum = ZERO;
    heirs.forEach((heir) => { fixedSum = add(fixedSum, heir.share); });

    let adjustment = null;
    let unassigned = ZERO;
    const left = sub(ONE, fixedSum);
    const residue = cmp(left, ZERO) > 0 ? left : ZERO;

    if (cmp(fixedSum, ONE) > 0) {
      adjustment = 'awl';
      heirs.forEach((heir) => { heir.share = div(heir.share, fixedSum); });
    }

    if (residuary) {
      const males = f[residuary.male];
      const females = residuary.female ? f[residuary.female] : 0;
      const units = females ? males * 2 + females : males;
      const give = (key, weight) => {
        const amount = mul(residue, frac(weight, units));
        const existing = heirs.get(key);
        if (existing) {
          existing.residue = amount;
          existing.share = add(existing.share, amount);
        } else {
          heirs.set(key, { key, count: f[key], fixed: null, residue: amount, share: amount, code: 'residue' });
        }
      };
      give(residuary.male, females ? males * 2 : males);
      if (females) give(residuary.female, females);
    } else if (cmp(residue, ZERO) > 0) {
      const receivers = [...heirs.values()].filter((heir) => heir.key !== 'husband' && heir.key !== 'wives');
      if (receivers.length) {
        adjustment = 'radd';
        const total = receivers.reduce((sum, heir) => add(sum, heir.fixed), ZERO);
        receivers.forEach((heir) => {
          heir.residue = mul(residue, div(heir.fixed, total));
          heir.share = add(heir.share, heir.residue);
        });
      } else {
        unassigned = residue;
      }
    }

    const list = KEYS.filter((key) => heirs.has(key)).map((key) => {
      const heir = heirs.get(key);
      return { ...heir, each: div(heir.share, frac(heir.count)) };
    });

    const total = list.reduce((sum, heir) => add(sum, heir.share), unassigned);
    if (cmp(total, ONE) !== 0) {
      throw new Error('Shares do not add up to the whole estate');
    }

    const parts = [...list.map((heir) => heir.each), unassigned]
      .reduce((acc, item) => (acc * item.d) / gcd(acc, item.d), 1n);

    return { heirs: list, blocked, residuary, adjustment, fixedSum, residue, unassigned, parts };
  }

  return { calculate, frac, add, sub, mul, div, cmp, toNumber, KEYS };
});
