const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/payments.service');
const { logAction } = require('../services/auditLog.service');

const getPayments = asyncHandler(async (req, res) => {
  const result = await service.listPayments(req.query);
  sendSuccess(res, {
    message: 'Payments retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getPayment = asyncHandler(async (req, res) => {
  const payment = await service.getPaymentById(req.params.id);
  sendSuccess(res, { message: 'Payment retrieved', data: payment });
});

const createPayment = asyncHandler(async (req, res) => {
  const payment = await service.createPayment(req.body, req.user.id);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Payment', entityId: payment.id, description: `Recorded payment of ${payment.amount} for invoice ${payment.invoice.invoiceNumber}` });
  sendSuccess(res, { statusCode: 201, message: 'Payment recorded successfully', data: payment });
});

module.exports = { getPayments, getPayment, createPayment };
