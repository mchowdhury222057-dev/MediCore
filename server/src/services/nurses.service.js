const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { generateCode } = require('../utils/codeGenerator');
const { hashPassword } = require('./auth.service');

const include = {
  department: true,
  ward: true,
  user: { select: { id: true, email: true, status: true } },
};

async function listNurses({ search, wardId, status, page = 1, limit = 10 }) {
  const where = {
    AND: [
      search
        ? {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { nurseCode: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {},
      wardId ? { wardId } : {},
      status ? { status } : {},
    ],
  };
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.nurse.findMany({ where, include, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
    prisma.nurse.count({ where }),
  ]);
  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getNurseById(id) {
  const nurse = await prisma.nurse.findUnique({ where: { id }, include });
  if (!nurse) throw ApiError.notFound('Nurse not found');
  return nurse;
}

async function getAssignedPatients(nurseId) {
  const nurse = await getNurseById(nurseId);
  if (!nurse.wardId) return [];
  return prisma.admission.findMany({
    where: { status: 'ADMITTED', bed: { wardId: nurse.wardId } },
    include: { patient: true, bed: true, doctor: true },
  });
}

async function createNurse(data) {
  const email = data.email.toLowerCase().trim();
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) throw ApiError.conflict('A user with this email already exists');

  const nurseCode = await generateCode('nurse', 'NR', 'nurseCode');
  const hashed = await hashPassword(data.password);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: `${data.firstName} ${data.lastName}`, email, password: hashed, phone: data.phone || null, role: 'NURSE' },
    });
    return tx.nurse.create({
      data: {
        userId: user.id,
        nurseCode,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone || null,
        email,
        departmentId: data.departmentId || null,
        wardId: data.wardId || null,
      },
      include,
    });
  });
}

async function updateNurse(id, data) {
  await getNurseById(id);
  const payload = { ...data };
  delete payload.password;
  delete payload.email;
  return prisma.nurse.update({ where: { id }, data: payload, include });
}

async function deleteNurse(id) {
  const nurse = await getNurseById(id);
  await prisma.user.delete({ where: { id: nurse.userId } });
}

module.exports = { listNurses, getNurseById, getAssignedPatients, createNurse, updateNurse, deleteNurse };
