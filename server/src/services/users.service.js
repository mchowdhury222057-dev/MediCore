const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { hashPassword } = require('./auth.service');

const publicSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
};

async function listUsers({ search, role, status, page = 1, limit = 10 }) {
  const where = {
    AND: [
      search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {},
      role ? { role } : {},
      status ? { status } : {},
    ],
  };

  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.user.findMany({ where, select: publicSelect, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
    prisma.user.count({ where }),
  ]);

  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getUserById(id) {
  const user = await prisma.user.findUnique({ where: { id }, select: publicSelect });
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

async function createUser({ name, email, password, phone, role, status }) {
  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (existing) throw ApiError.conflict('A user with this email already exists');

  const hashed = await hashPassword(password);
  return prisma.user.create({
    data: { name, email: email.toLowerCase().trim(), password: hashed, phone, role, status: status || 'ACTIVE' },
    select: publicSelect,
  });
}

async function updateUser(id, { name, email, phone, role, status, password }) {
  await getUserById(id);

  const data = { name, phone, role, status };
  if (email) data.email = email.toLowerCase().trim();
  if (password) data.password = await hashPassword(password);

  return prisma.user.update({ where: { id }, data, select: publicSelect });
}

async function deleteUser(id) {
  await getUserById(id);
  await prisma.user.delete({ where: { id } });
}

module.exports = { listUsers, getUserById, createUser, updateUser, deleteUser, publicSelect };
