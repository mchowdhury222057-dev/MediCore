const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { generateCode } = require('../utils/codeGenerator');
const { logAction } = require('./auditLog.service');
const { notifyUser } = require('./notifications.service');

const include = {
  patient: true,
  doctor: { select: { id: true, firstName: true, lastName: true, specialization: true, userId: true } },
  department: true,
};

async function listAppointments({ search, doctorId, departmentId, date, status, page = 1, limit = 10 }) {
  const where = {
    AND: [
      doctorId ? { doctorId } : {},
      departmentId ? { departmentId } : {},
      status ? { status } : {},
      date
        ? {
            appointmentDate: {
              gte: new Date(`${date}T00:00:00.000Z`),
              lte: new Date(`${date}T23:59:59.999Z`),
            },
          }
        : {},
      search
        ? {
            OR: [
              { appointmentCode: { contains: search, mode: 'insensitive' } },
              { patient: { firstName: { contains: search, mode: 'insensitive' } } },
              { patient: { lastName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {},
    ],
  };

  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.appointment.findMany({ where, include, skip, take: Number(limit), orderBy: [{ appointmentDate: 'desc' }, { appointmentTime: 'asc' }] }),
    prisma.appointment.count({ where }),
  ]);

  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getAppointmentById(id) {
  const appointment = await prisma.appointment.findUnique({ where: { id }, include });
  if (!appointment) throw ApiError.notFound('Appointment not found');
  return appointment;
}

async function assertSlotAvailable(doctorId, appointmentDate, appointmentTime, excludeId) {
  const conflict = await prisma.appointment.findFirst({
    where: {
      doctorId,
      appointmentDate: new Date(appointmentDate),
      appointmentTime,
      status: { in: ['SCHEDULED', 'CONFIRMED'] },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (conflict) {
    throw ApiError.conflict('This doctor already has an appointment scheduled at the selected date and time');
  }
}

async function createAppointment(data, actingUserId) {
  await assertSlotAvailable(data.doctorId, data.appointmentDate, data.appointmentTime);

  const appointmentCode = await generateCode('appointment', 'AP', 'appointmentCode');
  const appointment = await prisma.appointment.create({
    data: {
      appointmentCode,
      patientId: data.patientId,
      doctorId: data.doctorId,
      departmentId: data.departmentId,
      appointmentDate: new Date(data.appointmentDate),
      appointmentTime: data.appointmentTime,
      reason: data.reason || null,
      notes: data.notes || null,
    },
    include,
  });

  await notifyUser({
    userId: appointment.doctor.userId,
    title: 'New appointment scheduled',
    message: `${appointment.patient.firstName} ${appointment.patient.lastName} on ${new Date(appointment.appointmentDate).toDateString()} at ${appointment.appointmentTime}`,
    type: 'APPOINTMENT',
  });

  return appointment;
}

async function updateAppointment(id, data) {
  const existing = await getAppointmentById(id);
  if (data.appointmentDate || data.appointmentTime || data.doctorId) {
    await assertSlotAvailable(
      data.doctorId || existing.doctorId,
      data.appointmentDate || existing.appointmentDate,
      data.appointmentTime || existing.appointmentTime,
      id
    );
  }

  const payload = { ...data };
  if (payload.appointmentDate) payload.appointmentDate = new Date(payload.appointmentDate);

  return prisma.appointment.update({ where: { id }, data: payload, include });
}

async function updateStatus(id, status, actingUserId) {
  const appointment = await getAppointmentById(id);
  const updated = await prisma.appointment.update({ where: { id }, data: { status }, include });

  if (status === 'CANCELLED') {
    await notifyUser({
      userId: appointment.doctor.userId,
      title: 'Appointment cancelled',
      message: `Appointment ${appointment.appointmentCode} for ${appointment.patient.firstName} ${appointment.patient.lastName} was cancelled`,
      type: 'APPOINTMENT',
    });
  }

  await logAction({ userId: actingUserId, action: 'UPDATE_STATUS', entity: 'Appointment', entityId: id, description: `Appointment status changed to ${status}` });
  return updated;
}

async function deleteAppointment(id) {
  await getAppointmentById(id);
  await prisma.appointment.delete({ where: { id } });
}

module.exports = { listAppointments, getAppointmentById, createAppointment, updateAppointment, updateStatus, deleteAppointment };
