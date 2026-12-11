const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { notifyRoles } = require('./notifications.service');

async function getLowStock() {
  const medicines = await prisma.medicine.findMany({ include: { category: true }, orderBy: { stockQuantity: 'asc' } });
  return medicines.filter((m) => m.stockQuantity <= m.minimumStock);
}

async function getExpired() {
  return prisma.medicine.findMany({ where: { expiryDate: { lt: new Date() } }, include: { category: true }, orderBy: { expiryDate: 'asc' } });
}

async function dispenseMedicine({ medicineId, quantity, prescriptionItemId, notes }, performedById) {
  const qty = Number(quantity);
  if (!qty || qty <= 0) throw ApiError.badRequest('Dispense quantity must be greater than zero');

  const result = await prisma.$transaction(async (tx) => {
    const medicine = await tx.medicine.findUnique({ where: { id: medicineId } });
    if (!medicine) throw ApiError.notFound('Medicine not found');
    if (medicine.stockQuantity < qty) {
      throw ApiError.badRequest(`Insufficient stock. Only ${medicine.stockQuantity} unit(s) of ${medicine.name} available`);
    }

    const updatedMedicine = await tx.medicine.update({
      where: { id: medicineId },
      data: { stockQuantity: { decrement: qty } },
    });

    const transaction = await tx.pharmacyTransaction.create({
      data: {
        medicineId,
        type: 'DISPENSE',
        quantity: qty,
        prescriptionItemId: prescriptionItemId || null,
        performedById,
        notes: notes || null,
      },
      include: { medicine: true },
    });

    return { transaction, updatedMedicine };
  });

  if (result.updatedMedicine.stockQuantity <= result.updatedMedicine.minimumStock) {
    await notifyRoles(['PHARMACIST', 'SUPER_ADMIN'], {
      title: 'Low stock alert',
      message: `${result.updatedMedicine.name} is running low (${result.updatedMedicine.stockQuantity} left)`,
      type: 'STOCK',
    });
  }

  return result.transaction;
}

async function restockMedicine({ medicineId, quantity, notes }, performedById) {
  const qty = Number(quantity);
  if (!qty || qty <= 0) throw ApiError.badRequest('Restock quantity must be greater than zero');

  return prisma.$transaction(async (tx) => {
    const medicine = await tx.medicine.findUnique({ where: { id: medicineId } });
    if (!medicine) throw ApiError.notFound('Medicine not found');

    await tx.medicine.update({ where: { id: medicineId }, data: { stockQuantity: { increment: qty } } });

    return tx.pharmacyTransaction.create({
      data: { medicineId, type: 'RESTOCK', quantity: qty, performedById, notes: notes || null },
      include: { medicine: true },
    });
  });
}

async function listTransactions({ medicineId, type, page = 1, limit = 20 }) {
  const where = { AND: [medicineId ? { medicineId } : {}, type ? { type } : {}] };
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.pharmacyTransaction.findMany({
      where,
      include: { medicine: true, performedBy: { select: { name: true } }, prescriptionItem: true },
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
    }),
    prisma.pharmacyTransaction.count({ where }),
  ]);
  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

module.exports = { getLowStock, getExpired, dispenseMedicine, restockMedicine, listTransactions };
