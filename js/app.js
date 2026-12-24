(function () {
  'use strict';

  const { calculate, toNumber } = window.MirasEngine;
  const { parseAmount, inWords, settle } = window.MirasEstate;
  const { LABELS, shortName, bn, bnBig, people, steps, blockedText } = window.MirasExplain;

  const form = document.getElementById('form');
  const familyBox = document.getElementById('family');
  const errorBox = document.getElementById('errors');
  const resultBox = document.getElementById('result');

  const othersBox = document.getElementById('others');
  const addButton = document.getElementById('add-other');

  const MAX_COUNT = 30;

  const TONES = {
    husband: '#a8322a', wives: '#a8322a', father: '#1f4e79', mother: '#b8860b',
    sons: '#1b6b5f', daughters: '#6fae9b', grandsons: '#4c6b2f', granddaughters: '#9bb36b',
    grandfather: '#3f6f9f', paternalGrandmother: '#d0a23a', maternalGrandmother: '#c77f2e',
    fullBrothers: '#5b4a8a', fullSisters: '#9c8cc4', paternalBrothers: '#7a3f68',
    paternalSisters: '#bb86a9', maternalSiblings: '#8a6552'
  };

  const noSons = (f) => f.sons === 0;
  const noMaleLine = (f) => f.sons === 0 && f.grandsons === 0;
  const distantCanInherit = (f) => noMaleLine(f) && f.father !== 1 && f.grandfather !== 1 &&
    f.fullBrothers === 0 && f.paternalBrothers === 0;

  const GROUPS = [
    {
      title: 'স্বামী বা স্ত্রী',
      rows: [
        { key: 'husband', type: 'yesno', show: (f) => f.gender === 'female' },
        { key: 'wives', type: 'count', max: 4, show: (f) => f.gender === 'male', note: 'একাধিক হলে সংখ্যা বাড়ান' }
      ]
    },
    {
      title: 'সন্তান',
      hint: 'মৃত ব্যক্তির সব ঘরের নিজের সন্তান একসঙ্গে ধরুন। সৎ বা পালক সন্তান নয়।',
      rows: [
        { key: 'sons', type: 'count' },
        { key: 'daughters', type: 'count' }
      ]
    },
    {
      title: 'বাবা-মা',
      fold: true,
      rows: [
        { key: 'father', type: 'yesno' },
        { key: 'mother', type: 'yesno' }
      ]
    },
    {
      title: 'ভাই-বোন',
      fold: true,
      hint: 'মৃত ব্যক্তির ভাই-বোন। তাঁরা নিজেরা অংশ না পেলেও তাঁদের কারণে মায়ের অংশ বদলাতে পারে।',
      rows: [
        { key: 'fullBrothers', type: 'count' },
        { key: 'fullSisters', type: 'count' },
        { key: 'paternalBrothers', type: 'count' },
        { key: 'paternalSisters', type: 'count' },
        { key: 'maternalSiblings', type: 'count' }
      ]
    },
    {
      title: 'দাদা, দাদি, নানি',
      fold: true,
      hint: 'বাবা বা মা জীবিত না থাকলে এঁরা অংশ পেতে পারেন।',
      rows: [
        { key: 'grandfather', type: 'yesno' },
        { key: 'paternalGrandmother', type: 'yesno' },
        { key: 'maternalGrandmother', type: 'yesno' }
      ]
    },
    {
      title: 'নাতি-নাতনি',
      fold: true,
      hint: 'শুধু ছেলের সন্তান। মেয়ের সন্তান নয়।',
      rows: [
        { key: 'grandsons', type: 'count', show: noSons },
        { key: 'granddaughters', type: 'count', show: noSons }
      ]
    },
    {
      title: 'দূরের পুরুষ আত্মীয়',
      fold: true,
      hint: 'ছেলে, নাতি, বাবা, দাদা বা ভাই না থাকলে এঁরা অংশ পেতে পারেন।',
      rows: [
        { key: 'fullNephews', type: 'count', show: distantCanInherit },
        { key: 'paternalNephews', type: 'count', show: distantCanInherit, note: 'সেই ভাইয়ের ছেলে, যার সঙ্গে শুধু বাবা এক' },
        { key: 'fullUncles', type: 'count', show: distantCanInherit, note: 'বাবার আপন ভাই' },
        { key: 'paternalUncles', type: 'count', show: distantCanInherit, note: 'বাবার সেই ভাই, যার সঙ্গে শুধু দাদা এক' },
        { key: 'fullCousins', type: 'count', show: distantCanInherit },
        { key: 'paternalCousins', type: 'count', show: distantCanInherit }
      ]
    }
  ];

  const rows = GROUPS.flatMap((group) => group.rows);
  const others = [];
  let otherCount = 0;
  let state = {};

  function h(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([name, value]) => {
      if (name === 'text') node.textContent = value;
      else if (name === 'onclick') node.addEventListener('click', value);
      else if (name === 'tone') node.style.setProperty('--tone', value);
      else if (name === 'grow') node.style.flex = value + ' 1 0';
      else if (value !== false && value !== undefined) node.setAttribute(name, value === true ? '' : value);
    });
    children.flat().filter((child) => child !== null && child !== undefined && child !== false)
      .forEach((child) => node.append(child));
    return node;
  }

  function emptyState() {
    const fresh = { gender: 'male' };
    rows.forEach((row) => { fresh[row.key] = 0; });
    return fresh;
  }

  const visible = (row) => !row.show || row.show(state);

  function buildRow(row) {
    const label = LABELS[row.key];
    const text = h('div', { class: 'row-text' }, h('strong', { text: label }), row.note && h('small', { text: row.note }));
    if (row.type === 'yesno') {
      const option = (value, caption) => {
        const input = h('input', { type: 'radio', name: row.key, value, checked: value === '0' });
        input.addEventListener('change', () => { state[row.key] = Number(value); refresh(); });
        return h('label', {}, input, h('span', { text: caption }));
      };
      row.node = h('div', { class: 'row', role: 'radiogroup', 'aria-label': label + ' জীবিত?' }, text,
        h('div', { class: 'segmented' }, option('1', 'আছেন'), option('0', 'নেই')));
      return row.node;
    }
    const max = row.max || MAX_COUNT;
    const change = (delta) => {
      state[row.key] = Math.min(max, Math.max(0, state[row.key] + delta));
      refresh();
    };
    row.minus = h('button', { type: 'button', 'aria-label': label + ' একজন কমান', text: '−', onclick: () => change(-1) });
    row.plus = h('button', { type: 'button', 'aria-label': label + ' একজন বাড়ান', text: '+', onclick: () => change(1) });
    row.output = h('output', { 'aria-label': label });
    row.node = h('div', { class: 'row' }, text, h('div', { class: 'stepper' }, row.minus, row.output, row.plus));
    return row.node;
  }

  function buildFamily() {
    GROUPS.forEach((group) => {
      const body = [group.hint && h('p', { class: 'hint', text: group.hint }), group.rows.map(buildRow)].flat();
      if (group.fold) {
        group.status = h('span', { class: 'status' });
        group.node = h('details', { class: 'group' },
          h('summary', {}, h('h3', { text: group.title }), group.status), body);
      } else {
        group.node = h('div', { class: 'group' }, h('h3', { text: group.title }), body);
      }
      familyBox.append(group.node);
    });
  }

  function clearResult() {
    resultBox.hidden = true;
    clearErrors();
  }

  function refresh() {
    rows.forEach((row) => {
      if (!visible(row)) {
        state[row.key] = 0;
        if (row.type === 'yesno') row.node.querySelector('input[value="0"]').checked = true;
      }
    });
    GROUPS.forEach((group) => {
      group.rows.forEach((row) => {
        row.node.hidden = !visible(row);
        if (row.type === 'count') {
          row.output.textContent = bn(state[row.key]);
          row.minus.disabled = state[row.key] === 0;
          row.plus.disabled = state[row.key] === (row.max || MAX_COUNT);
        }
      });
      group.node.hidden = group.rows.every((row) => row.node.hidden);
      if (group.fold) {
        const present = group.rows.filter((row) => state[row.key] > 0);
        group.status.textContent = present.length
          ? present.map((row) => people(row.key, state[row.key])).join(', ')
          : 'কেউ নেই';
      }
    });
    clearResult();
  }

  function addOther() {
    otherCount += 1;
    const id = 'other-' + otherCount;
    const name = h('input', { id: id + '-name', type: 'text', autocomplete: 'off', maxlength: '60', placeholder: 'যেমন: হাসপাতালের বিল' });
    const amount = h('input', { id, type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-money': true, 'aria-describedby': id + '-words' });
    const item = { name, amount };
    item.node = h('div', { class: 'other' },
      h('div', { class: 'field' }, h('label', { for: id + '-name', text: 'কীসের খরচ' }), name),
      h('div', { class: 'field' }, h('label', { for: id, text: 'পরিমাণ (টাকা)' }), amount, h('p', { class: 'words', id: id + '-words' })),
      h('button', { type: 'button', class: 'remove', 'aria-label': 'এই খরচ মুছুন', text: '×', onclick: () => removeOther(item) }));
    others.push(item);
    othersBox.append(item.node);
    toggleRemove();
    return item;
  }

  function toggleRemove() {
    others.forEach((item) => { item.node.querySelector('.remove').hidden = others.length === 1; });
  }

  function removeOther(item) {
    others.splice(others.indexOf(item), 1);
    item.node.remove();
    toggleRemove();
    clearResult();
    updateStatus();
    addButton.focus();
  }

  function readForm() {
    const errors = [];
    const amount = (id, label) => {
      const target = document.getElementById(id);
      const { value, error } = parseAmount(target.value);
      if (error === 'format') errors.push({ text: label + ' শুধু সংখ্যায় লিখুন, যেমন ' + (id === 'land' ? '৩৩' : '২৪০০০০') + '।', target });
      if (error === 'large') errors.push({ text: label + ' অস্বাভাবিক বড়। সংখ্যাটি আবার দেখুন।', target });
      return value;
    };
    const estate = {
      cash: amount('cash', 'টাকার পরিমাণ'),
      land: amount('land', 'জমির পরিমাণ'),
      funeral: amount('funeral', 'দাফন-কাফনের খরচ'),
      debt: amount('debt', 'ঋণের পরিমাণ'),
      will: amount('will', 'ওসিয়তের পরিমাণ'),
      unit: form.elements.unit.value
    };
    estate.others = others.map((item) => {
      const name = item.name.value.trim();
      const known = errors.length;
      const value = amount(item.amount.id, 'খরচের পরিমাণ');
      if (name && !value && errors.length === known) {
        errors.push({ text: '“' + name + '” খরচের পরিমাণ লিখুন।', target: item.amount });
      }
      return { name: name || 'অন্যান্য খরচ', value };
    }).filter((item) => item.value > 0);
    estate.other = estate.others.reduce((sum, item) => sum + item.value, 0);
    if (!errors.length && estate.cash === 0 && estate.land === 0) {
      errors.push({ text: 'টাকা বা জমি, অন্তত একটির পরিমাণ লিখুন।', target: form.elements.cash });
    }
    return { estate, errors };
  }

  const taka = (value) => bn(value) + ' টাকা';
  const landDigits = (unit) => (unit === 'একর' || unit === 'বিঘা' ? 5 : 3);

  function assetLines(share, settled, estate) {
    const lines = [];
    if (settled.cash > 0) lines.push(taka(settled.cash * share));
    if (estate.land > 0) lines.push(bn(estate.land * share, landDigits(estate.unit)) + ' ' + estate.unit);
    return lines;
  }

  function shareItem(heir, result, settled, estate) {
    const each = toNumber(heir.each);
    const parts = (heir.each.n * result.parts) / heir.each.d;
    const lines = assetLines(each, settled, estate);
    const groupLines = assetLines(toNumber(heir.share), settled, estate);
    const many = heir.count > 1;
    return h('li', { class: 'share', tone: TONES[heir.key] || '#5f6f6d' },
      h('span', { class: 'swatch' }),
      h('div', {},
        h('strong', { text: people(heir.key, heir.count) }),
        h('p', { text: (many ? 'প্রত্যেকে ' : '') + bnBig(result.parts) + ' ভাগের ' + bnBig(parts) + ' ভাগ (' + bn(each * 100) + '%)' })),
      h('div', { class: 'amount' },
        lines.map((line, index) => h('b', { text: (many && index === 0 ? 'প্রত্যেকে ' : '') + line })),
        many && h('small', { text: 'সবাই মিলে ' + groupLines.join(' ও ') })));
  }

  function deductions(estate, settled) {
    const bits = [];
    if (estate.funeral) bits.push('দাফন-কাফন ' + taka(estate.funeral));
    if (estate.debt) bits.push('ঋণ ' + taka(estate.debt));
    estate.others.forEach((item) => bits.push(item.name + ' ' + taka(item.value)));
    if (settled.willPaid) bits.push('ওসিয়ত ' + taka(settled.willPaid));
    return bits;
  }

  function deductionStep(estate, settled) {
    const bits = deductions(estate, settled);
    if (!bits.length) return null;
    return {
      title: 'আগে খরচ ও ঋণ বাদ',
      text: 'ভাগের আগে বাদ যায়: ' + bits.join(', ') + '।' + (estate.cash ? ' এরপর ভাগ করার মতো থাকে ' + taka(settled.cash) + '।' : '')
    };
  }

  function notices(estate, settled) {
    const list = [];
    if (settled.shortage > 0 && estate.land > 0) {
      list.push('খরচ ও ঋণ শোধ করতে আরও ' + taka(settled.shortage) + ' দরকার। আগে জমির কিছু অংশ বিক্রি করে এটা শোধ করুন, তারপর যতটুকু জমি থাকে তা দিয়ে আবার হিসাব করুন। নিচের জমির হিসাবে এই ঋণ বাদ দেওয়া হয়নি।');
    }
    if (settled.willCut && settled.cash === 0) {
      list.push('ওসিয়তের ' + taka(estate.will) + ' বাদ দেওয়া হয়নি, কারণ খরচ ও ঋণের পর কোনো টাকা বাকি নেই। এটা জমি থেকে দিতে হলে আগে জমির দাম ধরে সর্বোচ্চ ১/৩ পর্যন্ত আলাদা করুন, তারপর বাকি জমি দিয়ে আবার হিসাব করুন।');
    } else if (settled.willCut) {
      list.push('ওসিয়ত খরচ ও ঋণ শোধের পর বাকি সম্পত্তির সর্বোচ্চ ১/৩ পর্যন্ত কার্যকর হয়। তাই ' + taka(estate.will) + 'র জায়গায় ' + taka(settled.willPaid) + ' ধরা হয়েছে। এর বেশি দিতে সব ওয়ারিশের সম্মতি লাগে।' +
        (estate.land > 0 ? ' এখানে জমির দাম ধরা হয়নি; জমির দাম যোগ করলে সীমা বাড়তে পারে।' : ''));
    }
    return list;
  }

  function generalNotes() {
    const list = [];
    const absent = ['father', 'mother'].filter((key) => !state[key]).map((key) => LABELS[key]);
    if (absent.length) {
      list.push('হিসাবে মৃত ব্যক্তির ' + absent.join(' ও ') + ' জীবিত নেই ধরা হয়েছে। জীবিত থাকলে ওপরে “বাবা-মা” অংশে বদলে আবার হিসাব করুন, কারণ তাঁরা সবসময় অংশ পান।');
    }
    if (state.sons > 0) {
      list.push('মৃত ব্যক্তির আগে তাঁর কোনো সন্তান মারা গিয়ে থাকলে এবং সেই সন্তানের ছেলেমেয়ে থাকলে: জীবিত ছেলে থাকায় শরিয়ত অনুযায়ী তারা অংশ পায় না। তবে বাংলাদেশের মুসলিম পারিবারিক আইন ১৯৬১-এর ৪ ধারায় তারা তাদের বাবা বা মায়ের অংশ পায়। এমন হলে আইনজীবী ও মুফতির পরামর্শ নিন।');
    } else {
      list.push('মৃত ব্যক্তির আগে তাঁর কোনো সন্তান মারা গিয়ে থাকলে বাংলাদেশের মুসলিম পারিবারিক আইন ১৯৬১-এর ৪ ধারায় সেই সন্তানের ছেলেমেয়ের হিসাব আলাদা হতে পারে। এখানে শুধু শরিয়তের হিসাব দেখানো হয়েছে।');
    }
    list.push('কেউ চাইলে নিজের অংশ বুঝে নেওয়ার পর স্বেচ্ছায় অন্যকে দিতে পারেন। চাপ দিয়ে কারও অংশ ছাড়িয়ে নেওয়া বৈধ নয়।');
    list.push('দশমিকের কারণে টাকার যোগফলে সামান্য কমবেশি হতে পারে।');
    return list;
  }

  function shareText(owner, result, estate, settled) {
    const cuts = deductions(estate, settled);
    const line = (label, count, share) => '• ' + label + (count > 1 ? ' (প্রত্যেকে)' : '') + ': ' +
      assetLines(toNumber(share), settled, estate).join(' ও ');
    return [
      '*' + owner + ' সম্পত্তির ভাগ*',
      cuts.length > 0 && 'আগে বাদ: ' + cuts.join(', '),
      'ভাগ হবে: ' + assetLines(1, settled, estate).join(' ও '),
      '',
      ...result.heirs.map((heir) => line(people(heir.key, heir.count), heir.count, heir.each)),
      result.unassigned.n > 0n && line('অবণ্টিত অংশ', 1, result.unassigned),
      '',
      ...notices(estate, settled).map((text) => 'খেয়াল করুন: ' + text.replace('নিচের জমির', 'জমির')),
      'হানাফি ফিকহ অনুযায়ী হিসাব। চূড়ান্ত বণ্টনের আগে একজন মুফতির সঙ্গে মিলিয়ে নিন।'
    ].filter((item) => item !== false).join('\n');
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      const area = h('textarea', { readonly: true, class: 'offscreen' });
      area.value = text;
      document.body.append(area);
      area.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch (failure) {
        copied = false;
      }
      area.remove();
      return copied;
    }
  }

  function copyControls(text) {
    const status = h('p', { class: 'copy-status', role: 'status' });
    const manual = h('textarea', { class: 'manual', readonly: true, rows: '8', 'aria-label': 'কপি করার লেখা', hidden: true });
    manual.value = text;
    const button = h('button', {
      type: 'button',
      class: 'plain',
      text: 'লেখা কপি করুন',
      onclick: async () => {
        const copied = await copyText(text);
        status.textContent = copied
          ? 'কপি হয়েছে। এখন WhatsApp খুলে পেস্ট করুন।'
          : 'নিজে থেকে কপি করা যায়নি। নিচের লেখাটি চেপে ধরে কপি করুন।';
        manual.hidden = copied;
        if (!copied) {
          manual.focus();
          manual.select();
        } else {
          button.focus({ preventScroll: true });
        }
      }
    });
    return { button, feedback: h('div', { class: 'no-print' }, status, manual) };
  }

  function render(result, estate, settled) {
    const name = form.elements.name.value.trim();
    const owner = name ? name + '-এর' : 'মৃত ব্যক্তির';
    const receiving = result.heirs.filter((heir) => heir.share.n > 0n);
    const assets = assetLines(1, settled, estate).join(' ও ');
    const segment = (label, count, share, tone) => h('div', { class: 'slice', tone, grow: toNumber(share) },
      h('div', { class: 'cells' }, Array.from({ length: count }, () => h('i'))), h('span', { text: label }));
    const segments = receiving.map((heir) =>
      segment(shortName(heir.key), heir.count, heir.share, TONES[heir.key] || '#5f6f6d'));
    if (result.unassigned.n) segments.push(segment('অবণ্টিত', 1, result.unassigned, '#c6d3d0'));

    const explanation = [deductionStep(estate, settled), ...steps(result)].filter(Boolean);
    const summary = receiving.map((heir) => {
      const parts = bnBig((heir.each.n * result.parts) / heir.each.d);
      return heir.count > 1 ? 'প্রত্যেক ' + LABELS[heir.key] + ' ' + parts + ' ভাগ' : LABELS[heir.key] + ' ' + parts + ' ভাগ';
    });
    if (result.unassigned.n) {
      summary.push('অবণ্টিত ' + bnBig((result.unassigned.n * result.parts) / result.unassigned.d) + ' ভাগ');
    }
    explanation.push({
      title: 'সব মিলিয়ে',
      text: 'সহজ হিসাবের জন্য পুরো সম্পত্তিকে ' + bnBig(result.parts) + ' সমান ভাগ ধরা হয়েছে। এর মধ্যে ' + summary.join(', ') + '।'
    });

    const copy = copyControls(shareText(owner, result, estate, settled));

    resultBox.replaceChildren(...[
      h('div', { class: 'result-head' },
        h('h2', { id: 'result-title', text: owner + ' সম্পত্তির ভাগ' }),
        h('div', { class: 'result-actions no-print' }, copy.button,
          h('button', { type: 'button', class: 'plain', text: 'প্রিন্ট', onclick: () => window.print() }))),
      copy.feedback,
      h('p', { class: 'total', text: 'ভাগ হবে: ' + assets }),
      notices(estate, settled).map((text) => h('p', { class: 'notice', text })),
      h('div', { class: 'bar', 'aria-hidden': 'true' }, segments),
      h('ul', { class: 'shares' }, result.heirs.map((heir) => shareItem(heir, result, settled, estate)),
        result.unassigned.n > 0n && h('li', { class: 'share', tone: '#c6d3d0' }, h('span', { class: 'swatch' }),
          h('div', {}, h('strong', { text: 'অবণ্টিত অংশ' }), h('p', { text: 'কারণ নিচের ব্যাখ্যায় আছে' })),
          h('div', { class: 'amount' }, assetLines(toNumber(result.unassigned), settled, estate).map((line) => h('b', { text: line }))))),
      h('h3', { text: 'কেন এভাবে ভাগ হলো' }),
      h('ol', { class: 'explain' }, explanation.map((step) => h('li', {}, h('b', { text: step.title }), step.text))),
      h('a', { class: 'dolil-link no-print', href: 'dolil.html', target: '_blank', rel: 'noopener', text: 'এই নিয়মগুলোর আয়াত ও হাদিস দেখুন' }),
      result.blocked.length > 0 && h('h3', { text: 'যাঁরা অংশ পাননি' }),
      result.blocked.length > 0 && h('ul', { class: 'blocked' }, result.blocked.map((item) =>
        h('li', {}, h('strong', { text: people(item.key, item.count) + ': ' }), blockedText(item)))),
      h('h3', { text: 'মনে রাখুন' }),
      h('ul', { class: 'general' }, generalNotes().map((text) => h('li', { text })))
    ].flat().filter(Boolean));
    resultBox.hidden = false;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    resultBox.focus({ preventScroll: true });
    resultBox.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }

  function clearErrors() {
    errorBox.hidden = true;
    form.querySelectorAll('.field-error').forEach((node) => node.remove());
    form.querySelectorAll('[aria-invalid]').forEach((input) => {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-errormessage');
    });
  }

  function showErrors(errors) {
    clearErrors();
    resultBox.hidden = true;
    errors.filter((error) => error.target).forEach(({ text, target }) => {
      const id = target.id + '-error';
      const details = target.closest('details');
      if (details) details.open = true;
      target.setAttribute('aria-invalid', 'true');
      target.setAttribute('aria-errormessage', id);
      (target.closest('.joined') || target).after(h('p', { class: 'field-error', id, text }));
    });
    errorBox.replaceChildren(h('ul', {}, errors.map((error) => h('li', { text: error.text }))));
    errorBox.hidden = false;
    const first = errors.find((error) => error.target);
    if (first) {
      first.target.focus({ preventScroll: true });
      first.target.closest('.field').scrollIntoView({ block: 'center' });
    } else {
      errorBox.scrollIntoView({ block: 'center' });
    }
  }

  function submit() {
    const { estate, errors } = readForm();
    if (errors.length) {
      showErrors(errors);
      return;
    }
    const settled = settle(estate);
    if (estate.land === 0 && settled.cash <= 0) {
      const other = others.find((item) => parseAmount(item.amount.value).value > 0);
      const target = estate.debt > 0 ? form.elements.debt : estate.funeral > 0 ? form.elements.funeral : other.amount;
      showErrors([{ text: 'দাফন, ঋণ ও অন্যান্য খরচ শোধ করার পর ভাগ করার মতো কোনো টাকা থাকে না।', target }]);
      return;
    }
    const family = {};
    rows.forEach((row) => { family[row.key] = state[row.key]; });
    if (!Object.values(family).some(Boolean)) {
      showErrors([{ text: 'এখন সবাইকে “নেই” ধরা আছে। যাঁরা জীবিত ছিলেন, অন্তত একজনের তথ্য দিন। তালিকার কেউই না থাকলে মুফতির পরামর্শ নিন।', target: null }]);
      return;
    }
    render(calculate(family), estate, settled);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearResult();
    try {
      submit();
    } catch (error) {
      console.error(error);
      showErrors([{ text: 'হিসাব করতে সমস্যা হয়েছে, তাই কোনো ফলাফল দেখানো হয়নি। পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।', target: null }]);
    }
  });

  function updateStatus() {
    const read = (id) => parseAmount(form.elements[id].value);
    const show = (id, amounts, text) => {
      document.getElementById(id).textContent = amounts.some((item) => item.error) ? 'সংখ্যা ঠিক নেই' : text;
    };
    const land = read('land');
    show('land-status', [land], land.value ? bn(land.value, landDigits(form.elements.unit.value)) + ' ' + form.elements.unit.value : '');
    const cuts = ['funeral', 'debt', 'will'].map(read);
    const total = cuts.reduce((sum, item) => sum + item.value, 0);
    show('cuts-status', cuts, total ? 'মোট ' + taka(total) : '');
    const extra = others.map((item) => parseAmount(item.amount.value));
    const extraTotal = extra.reduce((sum, item) => sum + item.value, 0);
    show('others-status', extra, extraTotal ? 'মোট ' + taka(extraTotal) : '');
  }

  form.addEventListener('input', (event) => {
    clearResult();
    updateStatus();
    if (event.target.matches('[data-money]')) {
      document.getElementById(event.target.id + '-words').textContent = inWords(parseAmount(event.target.value).value);
    }
  });

  addButton.addEventListener('click', () => addOther().name.focus());

  form.elements.gender.forEach((input) => input.addEventListener('change', () => {
    state.gender = input.value;
    refresh();
  }));

  form.addEventListener('reset', () => {
    state = emptyState();
    others.splice(0).forEach((item) => item.node.remove());
    addOther();
    form.querySelectorAll('.field .words, #land-status, #cuts-status, #others-status').forEach((node) => { node.textContent = ''; });
    form.querySelectorAll('details').forEach((node) => { node.open = false; });
    refresh();
    window.scrollTo({ top: 0 });
  });

  state = emptyState();
  buildFamily();
  form.reset();
  form.querySelector('.primary').disabled = false;
  window.MirasReady = true;
})();
