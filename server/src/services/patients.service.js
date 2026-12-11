const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { generateCode } = require('../utils/codeGenerator');

async function listPatients({ search, gender, page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc' }) {
  const where = {
    AND: [
      search
        ? {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { patientCode: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {},
      gender ? { gender } : {},
    ],
  };

  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.patient.findMany({ where, skip, take: Number(limit), orderBy: { [sortBy]: sortOrder } }),
    prisma.patient.count({ where }),
  ]);

  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getPatientById(id) {
  const patient = await prisma.patient.findUnique({ where: { id } });
  if (!patient) throw ApiError.notFound('Patient not found');
  return patient;
}

async function getPatientHistory(id) {
  await getPatientById(id);

  const [appointments, medicalRecords, prescriptions, labResults, admissions, invoices] = await Promise.all([
    prisma.appointment.findMany({
      where: { patientId: id },
      include: { doctor: { select: { firstName: true, lastName: true, specialization: true } }, department: true },
      orderBy: { appointmentDate: 'desc' },
    }),
    prisma.medicalRecord.findMany({
      where: { patientId: id },
      include: { doctor: { select: { firstName: true, lastName: true } } },
      orderBy: { recordDate: 'desc' },
    }),
    prisma.prescription.findMany({
      where: { patientId: id },
      include: { doctor: { select: { firstName: true, lastName: true } }, items: { include: { medicine: true } } },
      orderBy: { prescriptionDate: 'desc' },
    }),
    prisma.labResult.findMany({
      where: { patientId: id },
      include: { laboratoryTest: true, doctor: { select: { firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.admission.findMany({
      where: { patientId: id },
      include: { ward: true, bed: true, doctor: { select: { firstName: true, lastName: true } } },
      orderBy: { admissionDate: 'desc' },
    }),
    prisma.invoice.findMany({
      where: { patientId: id },
      include: { items: true, payments: true },
      orderBy: { invoiceDate: 'desc' },
    }),
  ]);

  return { appointments, medicalRecords, prescriptions, labResults, admissions, invoices };
}

async function createPatient(data) {
  const patientCode = await generateCode('patient', 'PT', 'patientCode');
  return prisma.patient.create({
    data: {
      patientCode,
      firstName: data.firstName,
      lastName: data.lastName,
      dateOfBirth: new Date(data.dateOfBirth),
      gender: data.gender,
      bloodGroup: data.bloodGroup || null,
      phone: data.phone || null,
      email: data.email || null,
      address: data.address || null,
      emergencyContactName: data.emergencyContactName || null,
      emergencyContactPhone: data.emergencyContactPhone || null,
    },
  });
}

async function updatePatient(id, data) {
  await getPatientById(id);
  const payload = { ...data };
  if (payload.dateOfBirth) payload.dateOfBirth = new Date(payload.dateOfBirth);
  delete payload.patientCode;
  return prisma.patient.update({ where: { id }, data: payload });
}

async function deletePatient(id) {
  await getPatientById(id);
  await prisma.patient.delete({ where: { id } });
}

module.exports = { listPatients, getPatientById, getPatientHistory, createPatient, updatePatient, deletePatient };
