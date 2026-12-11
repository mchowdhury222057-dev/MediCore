const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/notifications.service');

const getNotifications = asyncHandler(async (req, res) => {
  const result = await service.listNotifications(req.user.id, req.query);
  sendSuccess(res, {
    message: 'Notifications retrieved',
    data: result.items,
    meta: { total: result.total, unreadCount: result.unreadCount, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await service.markAsRead(req.params.id, req.user.id);
  sendSuccess(res, { message: 'Notification marked as read', data: notification });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await service.markAllAsRead(req.user.id);
  sendSuccess(res, { message: 'All notifications marked as read' });
});

module.exports = { getNotifications, markAsRead, markAllAsRead };
