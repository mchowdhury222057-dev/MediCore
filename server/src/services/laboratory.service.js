const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { generateCode } = require('../utils/codeGenerator');
const { notifyUser } = require('./notifications.service');

// ── Test catalog ──────────────────────────────────────────────

async function listTests({ search, status }) {
  const where = {
    AND: [
      search ? { name: { contains: search, mode: 'insensitive' } } : {},
      status ? { status } : {},
    ],
  };
  return prisma.laboratoryTest.findMany({ where, orderBy: { name: 'asc' } });
}

async function getTestById(id) {
  const test = await prisma.laboratoryTest.findUnique({ where: { id } });
  if (!test) throw ApiError.notFound('Laboratory test not found');
  return test;
}

async function createTest(data) {
  const testCode = await generateCode('laboratoryTest', 'LT', 'testCode');
  return prisma.laboratoryTest.create({
    data: {
      testCode,
      name: data.name,
      description: data.description || null,
      price: data.price,
      normalRange: data.normalRange || null,
    },
  });
}

async function updateTest(id, data) {
  await getTestById(id);
  return prisma.laboratoryTest.update({ where: { id }, data });
}

async function deleteTest(id) {
  await getTestById(id);
  await prisma.laboratoryTest.delete({ where: { id } });
}

// ── Results / requests ────────────────────────────────────────

const resultInclude = {
  patient: true,
  doctor: { select: { id: true, firstName: true, lastName: true, userId: true } },
  laboratoryTest: true,
  performedBy: { select: { id: true, name: true } },
};

async function listResults({ patientId, doctorId, status, page = 1, limit = 10 }) {
  const where = {
    AND: [patientId ? { patientId } : {}, doctorId ? { doctorId } : {}, status ? { status } : {}],
  };
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.labResult.findMany({ where, include: resultInclude, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
    prisma.labResult.count({ where }),
  ]);
  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getResultById(id) {
  const result = await prisma.labResult.findUnique({ where: { id }, include: resultInclude });
  if (!result) throw ApiError.notFound('Lab result not found');
  return result;
}

async function requestTest(data) {
  const test = await prisma.laboratoryTest.findUnique({ where: { id: data.laboratoryTestId } });
  if (!test) throw ApiError.badRequest('Selected laboratory test does not exist');

  return prisma.labResult.create({
    data: {
      patientId: data.patientId,
      doctorId: data.doctorId,
      laboratoryTestId: data.laboratoryTestId,
      appointmentId: data.appointmentId || null,
      status: 'REQUESTED',
    },
    include: resultInclude,
  });
}

async function updateResult(id, data, performedById) {
  const existing = await getResultById(id);
  const payload = {};
  if (data.result !== undefined) payload.result = data.result;
  if (data.remarks !== undefined) payload.remarks = data.remarks;
  if (data.status !== undefined) payload.status = data.status;

  if (data.status === 'COMPLETED') {
    payload.resultDate = new Date();
    payload.performedById = performedById;
  }

  const updated = await prisma.labResult.update({ where: { id }, data: payload, include: resultInclude });

  if (data.status === 'COMPLETED' && existing.status !== 'COMPLETED') {
    await notifyUser({
      userId: updated.doctor.userId,
      title: 'Lab result completed',
      message: `${updated.laboratoryTest.name} result is ready for ${updated.patient.firstName} ${updated.patient.lastName}`,
      type: 'LAB_RESULT',
    });
  }

  return updated;
}

module.exports = {
  listTests,
  getTestById,
  createTest,
  updateTest,
  deleteTest,
  listResults,
  getResultById,
  requestTest,
  updateResult,
};
