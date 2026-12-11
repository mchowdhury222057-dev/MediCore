const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { generateCode } = require('../utils/codeGenerator');
const { notifyRoles } = require('./notifications.service');

const include = {
  patient: true,
  doctor: { select: { id: true, firstName: true, lastName: true } },
  ward: true,
  bed: true,
};

async function listAdmissions({ search, wardId, status, page = 1, limit = 10 }) {
  const where = {
    AND: [
      wardId ? { bed: { wardId } } : {},
      status ? { status } : {},
      search
        ? {
            OR: [
              { admissionCode: { contains: search, mode: 'insensitive' } },
              { patient: { firstName: { contains: search, mode: 'insensitive' } } },
              { patient: { lastName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {},
    ],
  };
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.admission.findMany({ where, include, skip, take: Number(limit), orderBy: { admissionDate: 'desc' } }),
    prisma.admission.count({ where }),
  ]);
  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getAdmissionById(id) {
  const admission = await prisma.admission.findUnique({ where: { id }, include: { ...include, nursingNotes: { include: { nurse: true }, orderBy: { recordedAt: 'desc' } } } });
  if (!admission) throw ApiError.notFound('Admission not found');
  return admission;
}

async function createAdmission(data) {
  const admissionCode = await generateCode('admission', 'AD', 'admissionCode');

  const admission = await prisma.$transaction(async (tx) => {
    const bed = await tx.bed.findUnique({ where: { id: data.bedId } });
    if (!bed) throw ApiError.notFound('Bed not found');
    if (bed.status !== 'AVAILABLE') {
      throw ApiError.conflict('Selected bed is not available');
    }

    const created = await tx.admission.create({
      data: {
        admissionCode,
        patientId: data.patientId,
        doctorId: data.doctorId,
        wardId: data.wardId,
        bedId: data.bedId,
        reason: data.reason || null,
        notes: data.notes || null,
      },
      include,
    });

    await tx.bed.update({ where: { id: data.bedId }, data: { status: 'OCCUPIED' } });

    return created;
  });

  await notifyRoles(['ADMIN', 'SUPER_ADMIN'], {
    title: 'Patient admitted',
    message: `${admission.patient.firstName} ${admission.patient.lastName} admitted to ${admission.ward.name}, bed ${admission.bed.bedNumber}`,
    type: 'ADMISSION',
  });

  return admission;
}

async function transferAdmission(id, { wardId, bedId }) {
  return prisma.$transaction(async (tx) => {
    const admission = await tx.admission.findUnique({ where: { id }, include: { bed: true } });
    if (!admission) throw ApiError.notFound('Admission not found');
    if (admission.status !== 'ADMITTED') throw ApiError.badRequest('Only active admissions can be transferred');

    const newBed = await tx.bed.findUnique({ where: { id: bedId } });
    if (!newBed) throw ApiError.notFound('Target bed not found');
    if (newBed.status !== 'AVAILABLE') throw ApiError.conflict('Target bed is not available');

    await tx.bed.update({ where: { id: admission.bedId }, data: { status: 'AVAILABLE' } });
    await tx.bed.update({ where: { id: bedId }, data: { status: 'OCCUPIED' } });

    return tx.admission.update({
      where: { id },
      data: { wardId, bedId, status: 'TRANSFERRED' },
      include,
    });
  });
}

async function dischargePatient(id, { notes }) {
  return prisma.$transaction(async (tx) => {
    const admission = await tx.admission.findUnique({ where: { id }, include: { bed: true } });
    if (!admission) throw ApiError.notFound('Admission not found');
    if (admission.status === 'DISCHARGED') throw ApiError.badRequest('Patient is already discharged');

    const updated = await tx.admission.update({
      where: { id },
      data: { status: 'DISCHARGED', dischargeDate: new Date(), notes: notes || admission.notes },
      include,
    });

    await tx.bed.update({ where: { id: admission.bedId }, data: { status: 'AVAILABLE' } });

    return updated;
  });
}

async function addNursingNote(admissionId, data, nurseUserId) {
  const admission = await prisma.admission.findUnique({ where: { id: admissionId } });
  if (!admission) throw ApiError.notFound('Admission not found');

  const nurse = await prisma.nurse.findUnique({ where: { userId: nurseUserId } });
  if (!nurse) throw ApiError.forbidden('Only nurses can add nursing notes');

  return prisma.nursingNote.create({
    data: {
      admissionId,
      patientId: admission.patientId,
      nurseId: nurse.id,
      bloodPressure: data.bloodPressure || null,
      temperature: data.temperature || null,
      pulse: data.pulse || null,
      respirationRate: data.respirationRate || null,
      note: data.note || null,
    },
    include: { nurse: true },
  });
}

module.exports = { listAdmissions, getAdmissionById, createAdmission, transferAdmission, dischargePatient, addNursingNote };
