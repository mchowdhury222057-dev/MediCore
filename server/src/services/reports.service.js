const prisma = require('../config/prisma');

function resolveRange(range, startDate, endDate) {
  const now = new Date();
  if (range === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }
  if (range === 'week') {
    const start = new Date(now);
    start.setDate(start.getDate() - 7);
    return { start, end: now };
  }
  if (range === 'month') {
    const start = new Date(now);
    start.setDate(start.getDate() - 30);
    return { start, end: now };
  }
  if (startDate && endDate) {
    return { start: new Date(`${startDate}T00:00:00.000Z`), end: new Date(`${endDate}T23:59:59.999Z`) };
  }
  const start = new Date(now);
  start.setDate(start.getDate() - 30);
  return { start, end: now };
}

async function getDashboard() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const [
    totalPatients,
    todaysAppointments,
    admittedPatients,
    availableBeds,
    doctorsCount,
    pendingLabTests,
    medicines,
    todaysPayments,
    registrationsRaw,
    appointmentStatusRaw,
    revenueRaw,
    bedStatusRaw,
  ] = await Promise.all([
    prisma.patient.count(),
    prisma.appointment.count({ where: { appointmentDate: { gte: startOfDay, lte: endOfDay } } }),
    prisma.admission.count({ where: { status: 'ADMITTED' } }),
    prisma.bed.count({ where: { status: 'AVAILABLE' } }),
    prisma.doctor.count({ where: { status: 'ACTIVE' } }),
    prisma.labResult.count({ where: { status: { in: ['REQUESTED', 'IN_PROGRESS'] } } }),
    prisma.medicine.findMany({ select: { stockQuantity: true, minimumStock: true } }),
    prisma.payment.findMany({ where: { paymentDate: { gte: startOfDay, lte: endOfDay } }, select: { amount: true } }),
    prisma.patient.findMany({ select: { createdAt: true } }),
    prisma.appointment.groupBy({ by: ['status'], _count: { status: true } }),
    prisma.payment.findMany({ select: { amount: true, paymentDate: true } }),
    prisma.bed.groupBy({ by: ['status'], _count: { status: true } }),
  ]);

  const lowStockMedicines = medicines.filter((m) => m.stockQuantity <= m.minimumStock).length;
  const todaysRevenue = todaysPayments.reduce((sum, p) => sum + Number(p.amount), 0);

  const registrationsByMonth = {};
  registrationsRaw.forEach((p) => {
    const key = p.createdAt.toISOString().slice(0, 7);
    registrationsByMonth[key] = (registrationsByMonth[key] || 0) + 1;
  });

  const revenueByMonth = {};
  revenueRaw.forEach((p) => {
    const key = p.paymentDate.toISOString().slice(0, 7);
    revenueByMonth[key] = (revenueByMonth[key] || 0) + Number(p.amount);
  });

  return {
    stats: {
      totalPatients,
      todaysAppointments,
      admittedPatients,
      availableBeds,
      doctorsCount,
      pendingLabTests,
      lowStockMedicines,
      todaysRevenue,
    },
    charts: {
      patientRegistrations: Object.entries(registrationsByMonth).sort().map(([month, count]) => ({ month, count })),
      appointmentStatus: appointmentStatusRaw.map((a) => ({ status: a.status, count: a._count.status })),
      revenueByMonth: Object.entries(revenueByMonth).sort().map(([month, amount]) => ({ month, amount: Math.round(amount * 100) / 100 })),
      bedOccupancy: bedStatusRaw.map((b) => ({ status: b.status, count: b._count.status })),
    },
  };
}

async function getPatientsReport({ range, startDate, endDate }) {
  const { start, end } = resolveRange(range, startDate, endDate);
  const patients = await prisma.patient.findMany({ where: { createdAt: { gte: start, lte: end } } });
  const byGender = patients.reduce((acc, p) => {
    acc[p.gender] = (acc[p.gender] || 0) + 1;
    return acc;
  }, {});
  return { total: patients.length, byGender, range: { start, end } };
}

async function getAppointmentsReport({ range, startDate, endDate }) {
  const { start, end } = resolveRange(range, startDate, endDate);
  const grouped = await prisma.appointment.groupBy({
    by: ['status'],
    where: { appointmentDate: { gte: start, lte: end } },
    _count: { status: true },
  });
  const total = grouped.reduce((sum, g) => sum + g._count.status, 0);
  return { total, byStatus: grouped.map((g) => ({ status: g.status, count: g._count.status })), range: { start, end } };
}

async function getRevenueReport({ range, startDate, endDate }) {
  const { start, end } = resolveRange(range, startDate, endDate);
  const payments = await prisma.payment.findMany({ where: { paymentDate: { gte: start, lte: end } } });
  const total = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const byMethod = payments.reduce((acc, p) => {
    acc[p.paymentMethod] = (acc[p.paymentMethod] || 0) + Number(p.amount);
    return acc;
  }, {});
  return { total: Math.round(total * 100) / 100, byMethod, count: payments.length, range: { start, end } };
}

async function getBedOccupancyReport() {
  const beds = await prisma.bed.findMany({ include: { ward: true } });
  const byWard = {};
  beds.forEach((b) => {
    const key = b.ward.name;
    if (!byWard[key]) byWard[key] = { total: 0, occupied: 0, available: 0, maintenance: 0, reserved: 0 };
    byWard[key].total += 1;
    byWard[key][b.status.toLowerCase()] += 1;
  });
  return { totalBeds: beds.length, occupied: beds.filter((b) => b.status === 'OCCUPIED').length, byWard };
}

async function getPharmacyReport() {
  const medicines = await prisma.medicine.findMany();
  const lowStock = medicines.filter((m) => m.stockQuantity <= m.minimumStock);
  const expired = medicines.filter((m) => m.expiryDate < new Date());
  const totalStockValue = medicines.reduce((sum, m) => sum + Number(m.unitPrice) * m.stockQuantity, 0);
  return { totalMedicines: medicines.length, lowStockCount: lowStock.length, expiredCount: expired.length, totalStockValue: Math.round(totalStockValue * 100) / 100 };
}

async function getLaboratoryReport({ range, startDate, endDate }) {
  const { start, end } = resolveRange(range, startDate, endDate);
  const grouped = await prisma.labResult.groupBy({
    by: ['status'],
    where: { createdAt: { gte: start, lte: end } },
    _count: { status: true },
  });
  const total = grouped.reduce((sum, g) => sum + g._count.status, 0);
  return { total, byStatus: grouped.map((g) => ({ status: g.status, count: g._count.status })), range: { start, end } };
}

module.exports = {
  getDashboard,
  getPatientsReport,
  getAppointmentsReport,
  getRevenueReport,
  getBedOccupancyReport,
  getPharmacyReport,
  getLaboratoryReport,
};
