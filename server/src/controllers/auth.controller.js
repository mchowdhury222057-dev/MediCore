const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/apiResponse');
const { signToken, comparePassword, hashPassword } = require('../services/auth.service');
const { logAction } = require('../services/auditLog.service');

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  if (user.status !== 'ACTIVE') {
    throw ApiError.forbidden('This account has been deactivated. Contact an administrator.');
  }

  const isMatch = await comparePassword(password, user.password);
  if (!isMatch) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const token = signToken(user);
  await logAction({ userId: user.id, action: 'LOGIN', entity: 'User', entityId: user.id, description: `${user.name} logged in` });

  sendSuccess(res, {
    message: 'Login successful',
    data: {
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone },
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  await logAction({ userId: req.user.id, action: 'LOGOUT', entity: 'User', entityId: req.user.id, description: `${req.user.name} logged out` });
  sendSuccess(res, { message: 'Logged out successfully' });
});

const me = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      status: true,
      createdAt: true,
      doctor: true,
      nurse: true,
    },
  });
  if (!user) throw ApiError.notFound('User not found');
  sendSuccess(res, { message: 'Current user', data: user });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, password } = req.body;

  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  const isMatch = await comparePassword(currentPassword, user.password);
  if (!isMatch) {
    throw ApiError.badRequest('Current password is incorrect');
  }

  const hashed = await hashPassword(password);
  await prisma.user.update({ where: { id: user.id }, data: { password: hashed } });
  await logAction({ userId: user.id, action: 'UPDATE', entity: 'User', entityId: user.id, description: `${user.name} changed their password` });

  sendSuccess(res, { message: 'Password updated successfully' });
});

module.exports = { login, logout, me, changePassword };
