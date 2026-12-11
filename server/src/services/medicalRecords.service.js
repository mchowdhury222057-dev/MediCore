const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

const include = {
  patient: true,
  doctor: { select: { id: true, firstName: true, lastName: true, specialization: true } },
  appointment: true,
};

async function listMedicalRecords({ patientId, doctorId, page = 1, limit = 10 }) {
  const where = {
    AND: [patientId ? { patientId } : {}, doctorId ? { doctorId } : {}],
  };
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.medicalRecord.findMany({ where, include, skip, take: Number(limit), orderBy: { recordDate: 'desc' } }),
    prisma.medicalRecord.count({ where }),
  ]);
  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getMedicalRecordById(id) {
  const record = await prisma.medicalRecord.findUnique({
    where: { id },
    include: { ...include, prescriptions: { include: { items: { include: { medicine: true } } } } },
  });
  if (!record) throw ApiError.notFound('Medical record not found');
  return record;
}

async function createMedicalRecord(data) {
  return prisma.medicalRecord.create({
    data: {
      patientId: data.patientId,
      doctorId: data.doctorId,
      appointmentId: data.appointmentId || null,
      diagnosis: data.diagnosis,
      symptoms: data.symptoms || null,
      treatment: data.treatment || null,
      notes: data.notes || null,
    },
    include,
  });
}

async function updateMedicalRecord(id, data) {
  await getMedicalRecordById(id);
  return prisma.medicalRecord.update({ where: { id }, data, include });
}

module.exports = { listMedicalRecords, getMedicalRecordById, createMedicalRecord, updateMedicalRecord };
