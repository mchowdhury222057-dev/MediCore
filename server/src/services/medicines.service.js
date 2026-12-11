const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { generateCode } = require('../utils/codeGenerator');

const include = { category: true };

async function listMedicines({ search, categoryId, status, lowStockOnly, page = 1, limit = 10 }) {
  const where = {
    AND: [
      search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { genericName: { contains: search, mode: 'insensitive' } },
              { manufacturer: { contains: search, mode: 'insensitive' } },
              { medicineCode: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {},
      categoryId ? { categoryId } : {},
      status ? { status } : {},
    ],
  };

  const skip = (Number(page) - 1) * Number(limit);
  let items = await prisma.medicine.findMany({ where, include, orderBy: { name: 'asc' } });

  if (lowStockOnly === 'true') {
    items = items.filter((m) => m.stockQuantity <= m.minimumStock);
  }

  const total = items.length;
  const paged = items.slice(skip, skip + Number(limit));

  return { items: paged, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getMedicineById(id) {
  const medicine = await prisma.medicine.findUnique({ where: { id }, include });
  if (!medicine) throw ApiError.notFound('Medicine not found');
  return medicine;
}

async function createMedicine(data) {
  if (Number(data.unitPrice) < 0) throw ApiError.badRequest('Unit price cannot be negative');
  if (Number(data.stockQuantity) < 0) throw ApiError.badRequest('Stock quantity cannot be negative');

  const medicineCode = await generateCode('medicine', 'MD', 'medicineCode');
  return prisma.medicine.create({
    data: {
      medicineCode,
      name: data.name,
      genericName: data.genericName || null,
      categoryId: data.categoryId || null,
      manufacturer: data.manufacturer || null,
      unitPrice: data.unitPrice,
      stockQuantity: data.stockQuantity ?? 0,
      minimumStock: data.minimumStock ?? 10,
      expiryDate: new Date(data.expiryDate),
      description: data.description || null,
    },
    include,
  });
}

async function updateMedicine(id, data) {
  await getMedicineById(id);
  const payload = { ...data };
  if (payload.expiryDate) payload.expiryDate = new Date(payload.expiryDate);
  if (payload.unitPrice !== undefined && Number(payload.unitPrice) < 0) throw ApiError.badRequest('Unit price cannot be negative');
  if (payload.stockQuantity !== undefined && Number(payload.stockQuantity) < 0) throw ApiError.badRequest('Stock quantity cannot be negative');
  return prisma.medicine.update({ where: { id }, data: payload, include });
}

async function deleteMedicine(id) {
  await getMedicineById(id);
  await prisma.medicine.delete({ where: { id } });
}

async function listCategories() {
  return prisma.medicineCategory.findMany({ orderBy: { name: 'asc' } });
}

async function createCategory(data) {
  const existing = await prisma.medicineCategory.findUnique({ where: { name: data.name } });
  if (existing) throw ApiError.conflict('A category with this name already exists');
  return prisma.medicineCategory.create({ data });
}

module.exports = { listMedicines, getMedicineById, createMedicine, updateMedicine, deleteMedicine, listCategories, createCategory };
