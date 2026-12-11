const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { generateCode } = require('../utils/codeGenerator');

const include = { patient: true, items: true, payments: { orderBy: { paymentDate: 'desc' } } };

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

async function listInvoices({ search, patientId, status, page = 1, limit = 10 }) {
  const where = {
    AND: [
      patientId ? { patientId } : {},
      status ? { status } : {},
      search
        ? {
            OR: [
              { invoiceNumber: { contains: search, mode: 'insensitive' } },
              { patient: { firstName: { contains: search, mode: 'insensitive' } } },
              { patient: { lastName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {},
    ],
  };
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.invoice.findMany({ where, include, skip, take: Number(limit), orderBy: { invoiceDate: 'desc' } }),
    prisma.invoice.count({ where }),
  ]);
  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getInvoiceById(id) {
  const invoice = await prisma.invoice.findUnique({ where: { id }, include });
  if (!invoice) throw ApiError.notFound('Invoice not found');
  return invoice;
}

async function createInvoice(data) {
  if (!Array.isArray(data.items) || data.items.length === 0) {
    throw ApiError.badRequest('At least one invoice item is required');
  }

  const items = data.items.map((item) => {
    const quantity = Number(item.quantity) || 1;
    const unitPrice = Number(item.unitPrice);
    if (unitPrice < 0) throw ApiError.badRequest('Item price cannot be negative');
    return {
      itemType: item.itemType,
      description: item.description,
      quantity,
      unitPrice,
      total: round2(quantity * unitPrice),
      admissionId: item.admissionId || null,
    };
  });

  const subtotal = round2(items.reduce((sum, i) => sum + i.total, 0));
  const discount = round2(Number(data.discount) || 0);
  const tax = round2(Number(data.tax) || 0);
  const total = round2(subtotal - discount + tax);

  if (discount < 0 || tax < 0) throw ApiError.badRequest('Discount and tax cannot be negative');
  if (discount > subtotal) throw ApiError.badRequest('Discount cannot exceed the subtotal');

  const invoiceNumber = await generateCode('invoice', 'INV', 'invoiceNumber');

  return prisma.invoice.create({
    data: {
      invoiceNumber,
      patientId: data.patientId,
      subtotal,
      discount,
      tax,
      total,
      paidAmount: 0,
      dueAmount: total,
      status: 'PENDING',
      items: { create: items },
    },
    include,
  });
}

async function updateInvoiceStatus(id, status) {
  await getInvoiceById(id);
  return prisma.invoice.update({ where: { id }, data: { status }, include });
}

async function updateInvoice(id, data) {
  const invoice = await getInvoiceById(id);
  if (invoice.status === 'PAID' || invoice.status === 'CANCELLED') {
    throw ApiError.badRequest(`Cannot modify a ${invoice.status.toLowerCase()} invoice`);
  }

  const subtotal = Number(invoice.subtotal);
  const discount = data.discount !== undefined ? round2(Number(data.discount)) : Number(invoice.discount);
  const tax = data.tax !== undefined ? round2(Number(data.tax)) : Number(invoice.tax);
  if (discount < 0 || tax < 0) throw ApiError.badRequest('Discount and tax cannot be negative');
  if (discount > subtotal) throw ApiError.badRequest('Discount cannot exceed the subtotal');

  const total = round2(subtotal - discount + tax);
  const dueAmount = round2(total - Number(invoice.paidAmount));

  return prisma.invoice.update({
    where: { id },
    data: { discount, tax, total, dueAmount, status: dueAmount <= 0 ? 'PAID' : Number(invoice.paidAmount) > 0 ? 'PARTIAL' : 'PENDING' },
    include,
  });
}

module.exports = { listInvoices, getInvoiceById, createInvoice, updateInvoiceStatus, updateInvoice, round2 };
