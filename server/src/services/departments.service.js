const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

async function listDepartments({ search, status }) {
  const where = {
    AND: [
      search ? { name: { contains: search, mode: 'insensitive' } } : {},
      status ? { status } : {},
    ],
  };
  return prisma.department.findMany({
    where,
    include: { _count: { select: { doctors: true, nurses: true } } },
    orderBy: { name: 'asc' },
  });
}

async function getDepartmentById(id) {
  const department = await prisma.department.findUnique({
    where: { id },
    include: { doctors: true, _count: { select: { doctors: true, nurses: true } } },
  });
  if (!department) throw ApiError.notFound('Department not found');
  return department;
}

async function createDepartment(data) {
  const existing = await prisma.department.findUnique({ where: { name: data.name } });
  if (existing) throw ApiError.conflict('A department with this name already exists');
  return prisma.department.create({ data });
}

async function updateDepartment(id, data) {
  await getDepartmentById(id);
  return prisma.department.update({ where: { id }, data });
}

async function deleteDepartment(id) {
  await getDepartmentById(id);
  await prisma.department.delete({ where: { id } });
}

module.exports = { listDepartments, getDepartmentById, createDepartment, updateDepartment, deleteDepartment };
