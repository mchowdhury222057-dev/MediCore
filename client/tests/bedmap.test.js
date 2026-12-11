const { test } = require('node:test');
const assert = require('node:assert/strict');

const icons = require('../js/icons.js');
global.ICONS = icons.ICONS;
global.icon = icons.icon;
global.escapeHtml = require('../js/components.js').escapeHtml;
const { BED_STATUS_LABEL, summarizeBeds, renderBedMap, greetingFor, greetingLine, hasChartData, daySummary } = require('../js/bedmap.js');

const at = (h, m) => new Date(2026, 11, 15, h, m);

test('bed status labels', () => {
  assert.deepEqual(BED_STATUS_LABEL, { OCCUPIED: 'Occupied', AVAILABLE: 'Free', MAINTENANCE: 'Maintenance', RESERVED: 'Reserved' });
});

test('summarizeBeds counts occupied beds across wards', () => {
  const wards = [{ beds: [{ status: 'OCCUPIED' }, { status: 'AVAILABLE' }] }, { beds: [{ status: 'OCCUPIED' }] }];
  assert.deepEqual(summarizeBeds([{ beds: [{ status: 'OCCUPIED' }, { status: 'AVAILABLE' }, { status: 'OCCUPIED' }] }]), { occupied: 2, total: 3, percent: 67 });
  assert.deepEqual(summarizeBeds(wards), { occupied: 2, total: 3, percent: 67 });
});

test('summarizeBeds handles no data without NaN', () => {
  assert.deepEqual(summarizeBeds([]), { occupied: 0, total: 0, percent: 0 });
  assert.deepEqual(summarizeBeds(null), { occupied: 0, total: 0, percent: 0 });
  assert.deepEqual(summarizeBeds([{ beds: [] }, {}]), { occupied: 0, total: 0, percent: 0 });
});

test('renderBedMap escapes ward names and labels each bed', () => {
  const html = renderBedMap([{ name: '<img src=x onerror=alert(1)>', beds: [{ bedNumber: '01', status: 'MAINTENANCE' }] }]);
  assert.ok(html.includes('&lt;img'));
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('class="bedmap-bed maintenance"'));
  assert.ok(html.includes('title="Bed 01, Maintenance"'));
  assert.ok(html.includes('href="wards.html"'));
});

test('renderBedMap escapes bed numbers', () => {
  const html = renderBedMap([{ name: 'ICU', beds: [{ bedNumber: '"><b>', status: 'OCCUPIED' }] }]);
  assert.ok(!html.includes('"><b>'));
});

test('renderBedMap shows a legend with all four statuses', () => {
  const html = renderBedMap([{ name: 'ICU', beds: [{ bedNumber: '01', status: 'OCCUPIED' }] }]);
  assert.ok(html.includes('bedmap-legend'));
  for (const label of ['Occupied', 'Free', 'Maintenance', 'Reserved']) assert.ok(html.includes(label), label);
});

test('renderBedMap empty states', () => {
  assert.ok(renderBedMap([]).includes('No wards set up yet'));
  assert.ok(renderBedMap(null).includes('No wards set up yet'));
  assert.ok(renderBedMap([{ name: 'New ward', beds: [] }]).includes('No beds'));
});

test('greetingFor follows the time of day', () => {
  assert.equal(greetingFor(at(4, 59)), 'Good evening');
  assert.equal(greetingFor(at(5, 0)), 'Good morning');
  assert.equal(greetingFor(at(11, 59)), 'Good morning');
  assert.equal(greetingFor(at(12, 0)), 'Good afternoon');
  assert.equal(greetingFor(at(16, 59)), 'Good afternoon');
  assert.equal(greetingFor(at(17, 0)), 'Good evening');
});

test('daySummary describes appointments and beds', () => {
  assert.equal(daySummary({ todaysAppointments: 62 }, { occupied: 41, total: 52, percent: 79 }), '62 appointments today and 41 of 52 beds in use.');
  assert.equal(daySummary({ todaysAppointments: 1 }, { occupied: 0, total: 0, percent: 0 }), '1 appointment today.');
});

test('daySummary treats missing numbers as zero', () => {
  assert.equal(daySummary({}, { occupied: 0, total: 0, percent: 0 }), '0 appointments today.');
  assert.equal(daySummary(null, null), '0 appointments today.');
});

test('sortBeds orders beds by number without mutating the input', () => {
  const beds = [{ bedNumber: '03' }, { bedNumber: '10' }, { bedNumber: '01' }, { bedNumber: '2' }];
  assert.deepEqual(require('../js/bedmap.js').sortBeds(beds).map((b) => b.bedNumber), ['01', '2', '03', '10']);
  assert.equal(beds[0].bedNumber, '03');
});

test('renderBedMap lists beds in number order', () => {
  const html = renderBedMap([{ name: 'ICU', beds: [{ bedNumber: '03', status: 'OCCUPIED' }, { bedNumber: '01', status: 'AVAILABLE' }] }]);
  assert.ok(html.indexOf('Bed 01,') < html.indexOf('Bed 03,'));
});

test('greetingLine addresses people by first name', () => {
  assert.equal(greetingLine(at(9, 0), 'Sarah Ahmed'), 'Good morning, Sarah');
});

test('greetingLine leaves the name off for the system account or a missing name', () => {
  assert.equal(greetingLine(at(9, 0), 'System Administrator'), 'Good morning');
  assert.equal(greetingLine(at(14, 0), ''), 'Good afternoon');
  assert.equal(greetingLine(at(20, 0), undefined), 'Good evening');
});

test('hasChartData is false for empty or all-zero series', () => {
  assert.equal(hasChartData([]), false);
  assert.equal(hasChartData(undefined), false);
  assert.equal(hasChartData([0, 0, '0']), false);
  assert.equal(hasChartData([0, 3]), true);
  assert.equal(hasChartData(['1250.50']), true);
});
