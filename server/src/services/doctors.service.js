const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { generateCode } = require('../utils/codeGenerator');
const { hashPassword } = require('./auth.service');

const include = {
  department: true,
  user: { select: { id: true, email: true, status: true } },
};

async function listDoctors({ search, departmentId, status, page = 1, limit = 10 }) {
  const where = {
    AND: [
      search
        ? {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { doctorCode: { contains: search, mode: 'insensitive' } },
              { specialization: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {},
      departmentId ? { departmentId } : {},
      status ? { status } : {},
    ],
  };

  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.doctor.findMany({ where, include, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
    prisma.doctor.count({ where }),
  ]);

  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getDoctorById(id) {
  const doctor = await prisma.doctor.findUnique({ where: { id }, include });
  if (!doctor) throw ApiError.notFound('Doctor not found');
  return doctor;
}

async function getDoctorDashboard(doctorId) {
  await getDoctorById(doctorId);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const [todayAppointments, upcomingAppointments, pendingLabResults, recentRecords] = await Promise.all([
    prisma.appointment.findMany({
      where: { doctorId, appointmentDate: { gte: startOfDay, lte: endOfDay } },
      include: { patient: true },
      orderBy: { appointmentTime: 'asc' },
    }),
    prisma.appointment.findMany({
      where: { doctorId, appointmentDate: { gt: endOfDay }, status: { in: ['SCHEDULED', 'CONFIRMED'] } },
      include: { patient: true },
      orderBy: { appointmentDate: 'asc' },
      take: 10,
    }),
    prisma.labResult.findMany({
      where: { doctorId, status: { in: ['REQUESTED', 'IN_PROGRESS'] } },
      include: { patient: true, laboratoryTest: true },
    }),
    prisma.medicalRecord.findMany({
      where: { doctorId },
      include: { patient: true },
      orderBy: { recordDate: 'desc' },
      take: 10,
    }),
  ]);

  const assignedPatientIds = new Set(
    (await prisma.appointment.findMany({ where: { doctorId }, select: { patientId: true } })).map((a) => a.patientId)
  );

  return {
    todayAppointments,
    upcomingAppointments,
    assignedPatientsCount: assignedPatientIds.size,
    pendingLabResults,
    recentRecords,
  };
}

async function createDoctor(data) {
  const email = data.email.toLowerCase().trim();
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) throw ApiError.conflict('A user with this email already exists');

  const existingLicense = await prisma.doctor.findUnique({ where: { licenseNumber: data.licenseNumber } });
  if (existingLicense) throw ApiError.conflict('A doctor with this license number already exists');

  const doctorCode = await generateCode('doctor', 'DR', 'doctorCode');
  const hashed = await hashPassword(data.password);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: `${data.firstName} ${data.lastName}`, email, password: hashed, phone: data.phone || null, role: 'DOCTOR' },
    });
    return tx.doctor.create({
      data: {
        userId: user.id,
        doctorCode,
        firstName: data.firstName,
        lastName: data.lastName,
        specialization: data.specialization,
        phone: data.phone || null,
        email,
        departmentId: data.departmentId || null,
        licenseNumber: data.licenseNumber,
      },
      include,
    });
  });
}

async function updateDoctor(id, data) {
  await getDoctorById(id);
  const payload = { ...data };
  delete payload.password;
  delete payload.email;
  return prisma.doctor.update({ where: { id }, data: payload, include });
}

async function deleteDoctor(id) {
  const doctor = await getDoctorById(id);
  await prisma.user.delete({ where: { id: doctor.userId } });
}

module.exports = { listDoctors, getDoctorById, getDoctorDashboard, createDoctor, updateDoctor, deleteDoctor };
