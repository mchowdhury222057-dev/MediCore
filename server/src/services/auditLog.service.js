const prisma = require('../config/prisma');

/**
 * Fire-and-forget audit trail entry. Never throws — a logging failure
 * must not break the primary request.
 */
async function logAction({ userId, action, entity, entityId, description }) {
  try {
    await prisma.auditLog.create({
      data: { userId: userId || null, action, entity, entityId: entityId || null, description: description || null },
    });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}

module.exports = { logAction };
