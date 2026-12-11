const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { DEMO_ACCOUNTS, DEMO_PASSWORD } = require('../js/auth-page.js');
const seed = fs.readFileSync(path.join(__dirname, '../../server/prisma/seed.js'), 'utf8');

test('demo accounts are listed in presentation order', () => {
  assert.deepEqual(DEMO_ACCOUNTS.map((a) => a.role),
    ['Super admin', 'Admin', 'Doctor', 'Nurse', 'Pharmacist', 'Lab technician', 'Accountant']);
});

test('demo accounts match the accounts the seed creates', () => {
  const seeded = new Set([...seed.matchAll(/email: '([a-z.]+@medicore\.com)'/g)].map((m) => m[1]));
  assert.deepEqual(new Set(DEMO_ACCOUNTS.map((a) => a.email)), seeded);
});

test('demo password matches the seed', () => {
  const m = seed.match(/const DEMO_PASSWORD = '([^']+)'/);
  assert.ok(m, 'seed DEMO_PASSWORD not found');
  assert.equal(DEMO_PASSWORD, m[1]);
});
