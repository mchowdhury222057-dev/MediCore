const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

async function listWards() {
  return prisma.ward.findMany({
    include: { beds: true, _count: { select: { beds: true } } },
    orderBy: { name: 'asc' },
  });
}

async function getWardById(id) {
  const ward = await prisma.ward.findUnique({ where: { id }, include: { beds: true } });
  if (!ward) throw ApiError.notFound('Ward not found');
  return ward;
}

async function createWard(data) {
  const existing = await prisma.ward.findUnique({ where: { name: data.name } });
  if (existing) throw ApiError.conflict('A ward with this name already exists');
  return prisma.ward.create({
    data: { name: data.name, wardType: data.wardType, floor: data.floor || null, capacity: Number(data.capacity) },
  });
}

async function updateWard(id, data) {
  await getWardById(id);
  return prisma.ward.update({ where: { id }, data });
}

async function deleteWard(id) {
  await getWardById(id);
  await prisma.ward.delete({ where: { id } });
}

module.exports = { listWards, getWardById, createWard, updateWard, deleteWard };
