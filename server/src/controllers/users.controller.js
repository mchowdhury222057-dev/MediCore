const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const usersService = require('../services/users.service');
const { logAction } = require('../services/auditLog.service');

const getUsers = asyncHandler(async (req, res) => {
  const { search, role, status, page, limit } = req.query;
  const result = await usersService.listUsers({ search, role, status, page, limit });
  sendSuccess(res, {
    message: 'Users retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getUser = asyncHandler(async (req, res) => {
  const user = await usersService.getUserById(req.params.id);
  sendSuccess(res, { message: 'User retrieved', data: user });
});

const createUser = asyncHandler(async (req, res) => {
  const user = await usersService.createUser(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'User', entityId: user.id, description: `Created user ${user.email}` });
  sendSuccess(res, { statusCode: 201, message: 'User created successfully', data: user });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await usersService.updateUser(req.params.id, req.body);
  await logAction({ userId: req.user.id, action: 'UPDATE', entity: 'User', entityId: user.id, description: `Updated user ${user.email}` });
  sendSuccess(res, { message: 'User updated successfully', data: user });
});

const deleteUser = asyncHandler(async (req, res) => {
  await usersService.deleteUser(req.params.id);
  await logAction({ userId: req.user.id, action: 'DELETE', entity: 'User', entityId: req.params.id, description: 'Deleted a user account' });
  sendSuccess(res, { message: 'User deleted successfully' });
});

module.exports = { getUsers, getUser, createUser, updateUser, deleteUser };
