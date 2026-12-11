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
