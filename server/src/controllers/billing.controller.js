const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/billing.service');
const { logAction } = require('../services/auditLog.service');

const getInvoices = asyncHandler(async (req, res) => {
  const result = await service.listInvoices(req.query);
  sendSuccess(res, {
    message: 'Invoices retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getInvoice = asyncHandler(async (req, res) => {
  const invoice = await service.getInvoiceById(req.params.id);
  sendSuccess(res, { message: 'Invoice retrieved', data: invoice });
});

const createInvoice = asyncHandler(async (req, res) => {
  const invoice = await service.createInvoice(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Invoice', entityId: invoice.id, description: `Created invoice ${invoice.invoiceNumber} (total: ${invoice.total})` });
  sendSuccess(res, { statusCode: 201, message: 'Invoice created successfully', data: invoice });
});

const updateInvoice = asyncHandler(async (req, res) => {
  const invoice = await service.updateInvoice(req.params.id, req.body);
  sendSuccess(res, { message: 'Invoice updated successfully', data: invoice });
});

const updateStatus = asyncHandler(async (req, res) => {
  const invoice = await service.updateInvoiceStatus(req.params.id, req.body.status);
  sendSuccess(res, { message: 'Invoice status updated', data: invoice });
});

module.exports = { getInvoices, getInvoice, createInvoice, updateInvoice, updateStatus };
