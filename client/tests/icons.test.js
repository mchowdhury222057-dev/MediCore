const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ICONS, icon, hydrateIcons } = require('../js/icons.js');

const REQUIRED = ['dashboard', 'patient', 'appointment', 'records', 'admission', 'doctor', 'lab', 'prescription',
  'pharmacy', 'billing', 'reports', 'users', 'nurse', 'department', 'bed', 'audit', 'settings', 'menu', 'search',
  'bell', 'user', 'logout', 'plus', 'edit', 'trash', 'eye', 'close', 'check', 'alert', 'info', 'calendar', 'clock',
  'filter', 'chevron-left', 'chevron-right', 'money', 'flask', 'logo'];

test('icon() returns a decorative svg by default', () => {
  const svg = icon('bed');
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('class="i i-bed"'));
  assert.ok(svg.includes('aria-hidden="true"'));
  assert.ok(svg.includes('width="18"'));
  assert.ok(svg.includes(ICONS.bed));
});

test('icon() with a label is announced and escaped', () => {
  const svg = icon('bed', { size: 24, label: 'Beds & <wards>' });
  assert.ok(svg.includes('width="24"'));
  assert.ok(svg.includes('role="img"'));
  assert.ok(svg.includes('aria-label="Beds &amp; &lt;wards&gt;"'));
  assert.ok(!svg.includes('aria-hidden'));
});

test('unknown icon name returns empty string', () => {
  assert.equal(icon('nope'), '');
});

test('every required icon exists and all are distinct', () => {
  for (const name of REQUIRED) assert.ok(ICONS[name], `missing icon ${name}`);
  const bodies = REQUIRED.map((n) => ICONS[n]);
  assert.equal(new Set(bodies).size, bodies.length, 'two icons share the same drawing');
});

test('hydrateIcons fills every [data-icon] element under the root', () => {
  const els = [{ dataset: { icon: 'bed' }, innerHTML: '' }, { dataset: { icon: 'search' }, innerHTML: '' }];
  hydrateIcons({ querySelectorAll: (sel) => (sel === '[data-icon]' ? els : []) });
  assert.equal(els[0].innerHTML, icon('bed'));
  assert.equal(els[1].innerHTML, icon('search'));
});
