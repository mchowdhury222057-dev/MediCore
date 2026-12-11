const { test } = require('node:test');
const assert = require('node:assert/strict');

const icons = require('../js/icons.js');
global.ICONS = icons.ICONS;
global.icon = icons.icon;
const components = require('../js/components.js');

const navItems = () => components.NAV_SECTIONS.flatMap((s) => s.items);

test('every nav item names an icon from the icon set', () => {
  for (const item of navItems()) {
    assert.ok(icons.ICONS[item.icon], `${item.key} uses unknown icon "${item.icon}"`);
  }
});

test('nav icons are unique across items', () => {
  const names = navItems().map((i) => i.icon);
  assert.equal(new Set(names).size, names.length);
});

test('nav section labels are sentence case', () => {
  assert.deepEqual(components.NAV_SECTIONS.map((s) => s.label), [null, 'Patient care', 'Clinical', 'Operations', 'Administration']);
});

test('sentenceCase turns enum values into readable text', () => {
  assert.equal(components.sentenceCase('SEMI_PRIVATE'), 'Semi private');
  assert.equal(components.sentenceCase('NO_SHOW'), 'No show');
  assert.equal(components.sentenceCase(null), '');
  assert.equal(components.sentenceCase(undefined), '');
});

test('statusBadge renders sentence-case pills with the spec colours', () => {
  assert.equal(components.statusBadge('NO_SHOW'), '<span class="badge badge-warning">No show</span>');
  const confirmed = components.statusBadge('CONFIRMED');
  assert.ok(confirmed.includes('badge-success') && confirmed.includes('>Confirmed<'));
  assert.ok(components.statusBadge('COMPLETED').includes('badge-neutral'));
  assert.ok(components.statusBadge('SCHEDULED').includes('badge-info'));
  assert.ok(components.statusBadge('CANCELLED').includes('badge-danger'));
});

test('statusBadge with no status renders an empty neutral pill', () => {
  assert.equal(components.statusBadge(undefined), '<span class="badge badge-neutral"></span>');
});

test('formatCurrency shows taka with two decimals', () => {
  assert.equal(components.formatCurrency(1234.5), '৳ 1,234.50');
  assert.equal(components.formatCurrency(null), '৳ 0.00');
});

test('sentenceCase keeps known acronyms', () => {
  assert.equal(components.sentenceCase('ICU'), 'ICU');
  assert.equal(components.sentenceCase('SEMI_PRIVATE'), 'Semi private');
});
