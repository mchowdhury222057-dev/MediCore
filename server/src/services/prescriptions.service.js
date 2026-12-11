const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { generateCode } = require('../utils/codeGenerator');

const include = {
  patient: true,
  doctor: { select: { id: true, firstName: true, lastName: true, specialization: true } },
  items: { include: { medicine: true } },
};

async function listPrescriptions({ patientId, doctorId, status, page = 1, limit = 10 }) {
  const where = {
    AND: [patientId ? { patientId } : {}, doctorId ? { doctorId } : {}, status ? { status } : {}],
  };
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.prescription.findMany({ where, include, skip, take: Number(limit), orderBy: { prescriptionDate: 'desc' } }),
    prisma.prescription.count({ where }),
  ]);
  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getPrescriptionById(id) {
  const prescription = await prisma.prescription.findUnique({ where: { id }, include });
  if (!prescription) throw ApiError.notFound('Prescription not found');
  return prescription;
}

async function createPrescription(data) {
  if (!Array.isArray(data.items) || data.items.length === 0) {
    throw ApiError.badRequest('At least one medicine item is required');
  }
  for (const item of data.items) {
    if (!item.quantity || Number(item.quantity) <= 0) {
      throw ApiError.badRequest('Prescription item quantity must be greater than zero');
    }
  }

  const medicineIds = data.items.map((i) => i.medicineId);
  const medicines = await prisma.medicine.findMany({ where: { id: { in: medicineIds } } });
  if (medicines.length !== new Set(medicineIds).size) {
    throw ApiError.badRequest('One or more selected medicines do not exist');
  }

  const prescriptionCode = await generateCode('prescription', 'RX', 'prescriptionCode');

  return prisma.prescription.create({
    data: {
      prescriptionCode,
      patientId: data.patientId,
      doctorId: data.doctorId,
      medicalRecordId: data.medicalRecordId || null,
      notes: data.notes || null,
      items: {
        create: data.items.map((item) => ({
          medicineId: item.medicineId,
          dosage: item.dosage,
          frequency: item.frequency,
          duration: item.duration,
          quantity: Number(item.quantity),
          instructions: item.instructions || null,
        })),
      },
    },
    include,
  });
}

async function updatePrescriptionStatus(id, status) {
  await getPrescriptionById(id);
  return prisma.prescription.update({ where: { id }, data: { status }, include });
}

async function updatePrescription(id, data) {
  await getPrescriptionById(id);
  return prisma.prescription.update({ where: { id }, data: { notes: data.notes }, include });
}

module.exports = { listPrescriptions, getPrescriptionById, createPrescription, updatePrescriptionStatus, updatePrescription };
