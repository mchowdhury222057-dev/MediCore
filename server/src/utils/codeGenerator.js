const prisma = require('../config/prisma');

/**
 * Generates a sequential, human-readable code like "PT-000123".
 * Uses the current row count as the base and retries on collision
 * (handles rare race conditions under concurrent requests).
 */
async function generateCode(model, prefix, field = 'code') {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const count = await prisma[model].count();
    const nextNumber = count + 1 + attempt;
    const code = `${prefix}-${String(nextNumber).padStart(6, '0')}`;
    const existing = await prisma[model].findFirst({ where: { [field]: code } });
    if (!existing) return code;
  }
  return `${prefix}-${Date.now()}`;
}

module.exports = { generateCode };
