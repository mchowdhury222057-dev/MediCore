const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

const include = { ward: true };

async function listBeds({ wardId, status }) {
  const where = { AND: [wardId ? { wardId } : {}, status ? { status } : {}] };
  return prisma.bed.findMany({ where, include, orderBy: [{ wardId: 'asc' }, { bedNumber: 'asc' }] });
}

async function getBedById(id) {
  const bed = await prisma.bed.findUnique({ where: { id }, include });
  if (!bed) throw ApiError.notFound('Bed not found');
  return bed;
}

async function createBed(data) {
  const existing = await prisma.bed.findFirst({ where: { wardId: data.wardId, bedNumber: data.bedNumber } });
  if (existing) throw ApiError.conflict('A bed with this number already exists in the selected ward');
  return prisma.bed.create({ data: { wardId: data.wardId, bedNumber: data.bedNumber }, include });
}

async function updateBed(id, data) {
  await getBedById(id);
  return prisma.bed.update({ where: { id }, data, include });
}

async function updateBedStatus(id, status) {
  const bed = await getBedById(id);
  if (status === 'OCCUPIED') {
    throw ApiError.badRequest('A bed can only be marked occupied by admitting a patient');
  }
  if (bed.status === 'OCCUPIED') {
    throw ApiError.conflict('Cannot change status of an occupied bed. Discharge the patient first.');
  }
  return prisma.bed.update({ where: { id }, data: { status }, include });
}

async function deleteBed(id) {
  const bed = await getBedById(id);
  if (bed.status === 'OCCUPIED') throw ApiError.conflict('Cannot delete an occupied bed');
  await prisma.bed.delete({ where: { id } });
}

module.exports = { listBeds, getBedById, createBed, updateBed, updateBedStatus, deleteBed };
