(function (root) {
  'use strict';

  const E = root.MirasEngine;

  const LABELS = {
    husband: 'স্বামী',
    wives: 'স্ত্রী',
    father: 'বাবা',
    mother: 'মা',
    sons: 'ছেলে',
    daughters: 'মেয়ে',
    grandsons: 'ছেলের ছেলে (নাতি)',
    granddaughters: 'ছেলের মেয়ে (নাতনি)',
    grandfather: 'দাদা',
    paternalGrandmother: 'দাদি',
    maternalGrandmother: 'নানি',
    fullBrothers: 'আপন ভাই',
    fullSisters: 'আপন বোন',
    paternalBrothers: 'সৎ ভাই (বাবা এক)',
    paternalSisters: 'সৎ বোন (বাবা এক)',
    maternalSiblings: 'সৎ ভাই-বোন (মা এক)',
    fullNephews: 'আপন ভাইয়ের ছেলে',
    paternalNephews: 'সৎ ভাইয়ের ছেলে',
    fullUncles: 'আপন চাচা',
    paternalUncles: 'সৎ চাচা',
    fullCousins: 'আপন চাচার ছেলে',
    paternalCousins: 'সৎ চাচার ছেলে'
  };

  const SHORT = {
    grandsons: 'নাতি',
    granddaughters: 'নাতনি',
    paternalBrothers: 'সৎ ভাই',
    paternalSisters: 'সৎ বোন',
    maternalSiblings: 'সৎ ভাই-বোন',
    fullNephews: 'ভাতিজা',
    paternalNephews: 'ভাতিজা',
    fullUncles: 'চাচা',
    paternalUncles: 'চাচা',
    fullCousins: 'চাচাতো ভাই',
    paternalCousins: 'চাচাতো ভাই'
  };

  const bn = (value, digits = 2) => Number(value).toLocaleString('bn-BD', { maximumFractionDigits: digits });
  const bnBig = (value) => value.toLocaleString('bn-BD');
  const fraction = (f) => (f.d === 1n ? bnBig(f.n) : bnBig(f.n) + '/' + bnBig(f.d));
  const shortName = (key) => SHORT[key] || LABELS[key];
  const people = (key, count) => (count > 1 ? bn(count) + ' জন ' + LABELS[key] : LABELS[key]);

  const counted = (key, count) => bn(count) + ' জন ' + LABELS[key];

  const REASONS = {
    spouseWithChild: (h) => 'মৃত ব্যক্তির সন্তান বা ছেলের সন্তান থাকায় ' + (h.key === 'husband' ? 'স্বামী পান ১/৪।' : 'স্ত্রী পান ১/৮।') +
      (h.count > 1 ? ' স্ত্রী একাধিক হলেও মোট অংশ একই থাকে, সবাই মিলে সমান ভাগে নেন।' : ''),
    spouseNoChild: (h) => 'মৃত ব্যক্তির সন্তান বা ছেলের সন্তান না থাকায় ' + (h.key === 'husband' ? 'স্বামী পান ১/২।' : 'স্ত্রী পান ১/৪।') +
      (h.count > 1 ? ' স্ত্রী একাধিক হলেও মোট অংশ একই থাকে, সবাই মিলে সমান ভাগে নেন।' : ''),
    motherWithChild: () => 'মৃত ব্যক্তির সন্তান বা ছেলের সন্তান থাকায় মা পান ১/৬।',
    motherWithSiblings: () => 'মৃত ব্যক্তির একাধিক ভাই-বোন থাকায় মা পান ১/৬। ভাই-বোনেরা নিজেরা কিছু না পেলেও মায়ের অংশ এভাবে কমে।',
    motherThirdOfRest: () => 'সন্তান নেই, আর স্বামী বা স্ত্রীর সঙ্গে বাবাও আছেন। তাই স্বামী বা স্ত্রীর অংশ দেওয়ার পর যা থাকে, মা তার ১/৩ পান।',
    motherNoChild: () => 'সন্তান নেই এবং একাধিক ভাই-বোনও নেই। তাই মা পান ১/৩।',
    grandmother: (h) => 'মা না থাকায় ' + LABELS[h.key] + ' পান ১/৬।',
    grandmothersShared: () => 'মা ও বাবা না থাকায় দাদি ও নানি মিলে ১/৬ পান, সমান দুই ভাগে।',
    fatherWithSon: (h) => 'মৃত ব্যক্তির ছেলে (বা ছেলের ছেলে) থাকায় ' + LABELS[h.key] + ' পান ১/৬।',
    fatherWithDaughter: (h) => 'মৃত ব্যক্তির ছেলে বা নাতি নেই, কিন্তু মেয়ে বা নাতনি আছে। তাই ' + LABELS[h.key] + ' প্রথমে পান ১/৬। সবাইকে দেওয়ার পর কিছু বাঁচলে সেটাও তিনি পান।',
    oneDaughter: () => 'ছেলে নেই, মেয়ে একজন। তাই মেয়ে পান অর্ধেক (১/২)।',
    manyDaughters: () => 'ছেলে নেই, মেয়ে একাধিক। তাই সব মেয়ে মিলে পান ২/৩, সমান ভাগে।',
    oneGranddaughter: () => 'ছেলে, মেয়ে বা নাতি নেই। তাই একমাত্র নাতনি মেয়ের জায়গায় অর্ধেক (১/২) পান।',
    manyGranddaughters: () => 'ছেলে, মেয়ে বা নাতি নেই। তাই নাতনিরা মেয়েদের জায়গায় মিলে ২/৩ পান।',
    granddaughterCompletes: () => 'একমাত্র মেয়ে অর্ধেক পেয়েছেন। মেয়েদের দিকের মোট ২/৩ পূর্ণ করতে নাতনি পান বাকি ১/৬।',
    oneMaternal: () => 'সন্তান, বাবা ও দাদা কেউ নেই। তাই মায়ের দিকের একজন সৎ ভাই বা বোন পান ১/৬।',
    manyMaternal: () => 'সন্তান, বাবা ও দাদা কেউ নেই। তাই মায়ের দিকের সৎ ভাই-বোনেরা মিলে ১/৩ পান। এখানে ভাই ও বোন সমান পান।',
    oneSister: (h) => 'সন্তান, বাবা, দাদা ও এই স্তরের কোনো ভাই নেই। তাই একজন ' + LABELS[h.key] + ' পান অর্ধেক (১/২)।',
    manySisters: (h) => 'সন্তান, বাবা, দাদা ও এই স্তরের কোনো ভাই নেই। তাই ' + LABELS[h.key] + ' কয়েকজন মিলে পান ২/৩।',
    paternalSisterCompletes: () => 'একমাত্র আপন বোন অর্ধেক পেয়েছেন। বোনদের মোট ২/৩ পূর্ণ করতে বাবার দিকের সৎ বোন পান ১/৬।'
  };

  function residueText(result) {
    const { residuary, residue } = result;
    const get = (key) => result.heirs.find((heir) => heir.key === key);
    const male = get(residuary.male);
    const female = residuary.female ? get(residuary.female) : null;
    if (!residue.n) {
      const fatherLike = residuary.code === 'forefather' && male.fixed;
      return people(residuary.male, male.count) + (fatherLike
        ? ' বাড়তি কিছু পাননি, কারণ নির্দিষ্ট অংশগুলো দেওয়ার পর কিছুই বাকি নেই। তিনি শুধু নিজের নির্দিষ্ট অংশটুকু পেয়েছেন।'
        : ' অবশিষ্ট সম্পত্তির হকদার ছিলেন, কিন্তু নির্দিষ্ট অংশগুলো দেওয়ার পর কিছুই বাকি নেই। তাই কিছু পাননি।');
    }
    const amount = result.fixedSum.n ? 'বাকি থাকে ' + fraction(residue) + '।' : 'এখানে নির্দিষ্ট অংশ আগে কাউকে দিতে হয়নি, তাই পুরো সম্পত্তিই এই ধাপে আসে।';
    if (female) {
      const units = male.count * 2 + female.count;
      return amount + ' এটা ' + counted(residuary.male, male.count) + ' ও ' + counted(residuary.female, female.count) +
        ' পান। নিয়ম হলো, একজন পুরুষ পান একজন নারীর দ্বিগুণ। তাই বাকি অংশকে ' + bn(units) + ' ভাগ করা হয়: (' +
        bn(male.count) + ' × ২) + ' + bn(female.count) + ' = ' + bn(units) + '। প্রত্যেক ' + LABELS[residuary.male] +
        ' ২ ভাগ, প্রত্যেক ' + LABELS[residuary.female] + ' ১ ভাগ।';
    }
    if (residuary.code === 'forefather') {
      return amount + ' মৃত ব্যক্তির ছেলে বা নাতি না থাকায় এটা ' + LABELS[residuary.male] + ' পান।';
    }
    if (residuary.code === 'sistersWithDaughters') {
      return amount + ' মৃত ব্যক্তির মেয়ে বা নাতনির সঙ্গে বোন থাকলে বাকি অংশ বোন পান। তাই এটা ' + people(residuary.male, male.count) + ' পান।';
    }
    const equal = male.count > 1 ? ' সবাই সমান ভাগে।' : '';
    const nearest = residuary.code === 'children' ? '' : ' আরও কাছের কোনো পুরুষ ওয়ারিশ না থাকায়';
    return amount + nearest + ' এটা ' + people(residuary.male, male.count) + ' পান।' + equal;
  }

  function steps(result) {
    const list = [];
    result.heirs.filter((heir) => heir.fixed).forEach((heir) => {
      list.push({ title: people(heir.key, heir.count) + ': ' + fraction(heir.fixed), text: REASONS[heir.code](heir) });
    });
    if (result.adjustment === 'awl') {
      list.push({
        title: 'সবার অংশ একটু করে কমানো (আওল)',
        text: 'নির্দিষ্ট অংশগুলোর যোগফল ' + fraction(result.fixedSum) + ', যা মোট সম্পত্তির চেয়ে বেশি। তাই সবার অংশ একই হারে কমানো হয়েছে, যেন কারও ওপর আলাদা করে ক্ষতি না পড়ে। এজন্য ওপরের অংশের চেয়ে সবার চূড়ান্ত অংশ সামান্য কম।'
      });
    }
    if (result.residuary) {
      list.push({ title: 'এরপর বাকি অংশ', text: residueText(result) });
    } else if (result.adjustment === 'radd') {
      const receivers = result.heirs.filter((heir) => heir.key !== 'husband' && heir.key !== 'wives');
      const spouse = result.heirs.length !== receivers.length;
      list.push({
        title: 'বাকি অংশ ফেরত (রদ)',
        text: 'বাকি থাকে ' + fraction(result.residue) + ', কিন্তু এটা নেওয়ার মতো কোনো পুরুষ আত্মীয় নেই। তাই ' +
          receivers.map((heir) => people(heir.key, heir.count)).join(', ') +
          (receivers.length > 1 ? ' নিজ নিজ অংশের হারে এটাও পান।' : ' এটাও পান।') +
          (spouse ? ' স্বামী বা স্ত্রী এই বাড়তি অংশ পান না।' : '')
      });
    } else if (result.unassigned.n) {
      list.push({
        title: 'অবণ্টিত অংশ: ' + fraction(result.unassigned),
        text: 'স্বামী বা স্ত্রী ছাড়া তালিকার আর কোনো ওয়ারিশ নেই। এই অংশ দূরের আত্মীয়রা (যেমন মেয়ের সন্তান, বোনের সন্তান, মামা, খালা, ফুফু) পেতে পারেন। কেউ না থাকলে কী হবে, তা একজন মুফতির কাছ থেকে জেনে নিন।'
      });
    }
    return list;
  }

  function blockedText(item) {
    if (item.key === 'granddaughters' && item.by === 'daughters') {
      return 'একাধিক মেয়ে থাকায় মেয়েদের দিকের ২/৩ পূর্ণ হয়ে গেছে, আর নাতনির সঙ্গে কোনো নাতিও নেই।';
    }
    if (item.key === 'paternalSisters' && item.by === 'fullSisters') {
      return 'আপন বোনেরা বোনদের পুরো অংশ পেয়ে গেছেন।';
    }
    return LABELS[item.by] + ' জীবিত থাকায় বাদ পড়েছেন, কারণ মিরাসে তাঁর অধিকার আগে।';
  }

  root.MirasExplain = { LABELS, shortName, bn, bnBig, fraction, people, steps, blockedText, toNumber: E.toNumber };
})(window);
