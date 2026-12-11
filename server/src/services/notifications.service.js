const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

/**
 * Creates an in-app notification for a user. Never throws — a failed
 * notification must not break the primary workflow that triggered it.
 */
async function notifyUser({ userId, title, message, type = 'GENERAL' }) {
  if (!userId) return null;
  try {
    return await prisma.notification.create({ data: { userId, title, message, type } });
  } catch (err) {
    console.error('Failed to create notification:', err.message);
    return null;
  }
}

async function notifyRoles(roles, { title, message, type = 'GENERAL' }) {
  try {
    const users = await prisma.user.findMany({ where: { role: { in: roles }, status: 'ACTIVE' }, select: { id: true } });
    if (users.length === 0) return;
    await prisma.notification.createMany({
      data: users.map((u) => ({ userId: u.id, title, message, type })),
    });
  } catch (err) {
    console.error('Failed to broadcast notification:', err.message);
  }
}

async function listNotifications(userId, { isRead, page = 1, limit = 20 }) {
  const where = { userId, ...(isRead !== undefined ? { isRead: isRead === 'true' } : {}) };
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);
  return { items, total, unreadCount, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function markAsRead(id, userId) {
  const notification = await prisma.notification.findUnique({ where: { id } });
  if (!notification || notification.userId !== userId) throw ApiError.notFound('Notification not found');
  return prisma.notification.update({ where: { id }, data: { isRead: true } });
}

async function markAllAsRead(userId) {
  await prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } });
}

module.exports = { notifyUser, notifyRoles, listNotifications, markAsRead, markAllAsRead };
