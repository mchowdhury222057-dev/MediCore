const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { round2 } = require('./billing.service');

async function listPayments({ invoiceId, page = 1, limit = 10 }) {
  const where = invoiceId ? { invoiceId } : {};
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      include: { invoice: { include: { patient: true } }, receivedBy: { select: { name: true } } },
      skip,
      take: Number(limit),
      orderBy: { paymentDate: 'desc' },
    }),
    prisma.payment.count({ where }),
  ]);
  return { items, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 };
}

async function getPaymentById(id) {
  const payment = await prisma.payment.findUnique({
    where: { id },
    include: { invoice: { include: { patient: true } }, receivedBy: { select: { name: true } } },
  });
  if (!payment) throw ApiError.notFound('Payment not found');
  return payment;
}

async function createPayment(data, receivedById) {
  const amount = round2(Number(data.amount));
  if (!amount || amount <= 0) throw ApiError.badRequest('Payment amount must be greater than zero');

  return prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({ where: { id: data.invoiceId } });
    if (!invoice) throw ApiError.notFound('Invoice not found');
    if (invoice.status === 'CANCELLED') throw ApiError.badRequest('Cannot record a payment against a cancelled invoice');
    if (invoice.status === 'PAID') throw ApiError.badRequest('This invoice has already been paid in full');

    const dueAmount = Number(invoice.dueAmount);
    if (amount > dueAmount) {
      throw ApiError.badRequest(`Payment amount ($${amount}) cannot exceed the due amount ($${dueAmount})`);
    }

    const payment = await tx.payment.create({
      data: {
        invoiceId: data.invoiceId,
        amount,
        paymentMethod: data.paymentMethod,
        transactionReference: data.transactionReference || null,
        receivedById,
        notes: data.notes || null,
      },
    });

    const newPaidAmount = round2(Number(invoice.paidAmount) + amount);
    const newDueAmount = round2(Number(invoice.total) - newPaidAmount);
    const newStatus = newDueAmount <= 0 ? 'PAID' : 'PARTIAL';

    await tx.invoice.update({
      where: { id: data.invoiceId },
      data: { paidAmount: newPaidAmount, dueAmount: newDueAmount, status: newStatus },
    });

    return tx.payment.findUnique({
      where: { id: payment.id },
      include: { invoice: { include: { patient: true } }, receivedBy: { select: { name: true } } },
    });
  });
}

module.exports = { listPayments, getPaymentById, createPayment };
