const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/pharmacy.service');
const { logAction } = require('../services/auditLog.service');

const getLowStock = asyncHandler(async (req, res) => {
  const medicines = await service.getLowStock();
  sendSuccess(res, { message: 'Low stock medicines retrieved', data: medicines });
});

const getExpired = asyncHandler(async (req, res) => {
  const medicines = await service.getExpired();
  sendSuccess(res, { message: 'Expired medicines retrieved', data: medicines });
});

const dispense = asyncHandler(async (req, res) => {
  const transaction = await service.dispenseMedicine(req.body, req.user.id);
  await logAction({ userId: req.user.id, action: 'DISPENSE', entity: 'Medicine', entityId: transaction.medicineId, description: `Dispensed ${transaction.quantity} unit(s) of ${transaction.medicine.name}` });
  sendSuccess(res, { statusCode: 201, message: 'Medicine dispensed successfully', data: transaction });
});

const restock = asyncHandler(async (req, res) => {
  const transaction = await service.restockMedicine(req.body, req.user.id);
  await logAction({ userId: req.user.id, action: 'RESTOCK', entity: 'Medicine', entityId: transaction.medicineId, description: `Restocked ${transaction.quantity} unit(s) of ${transaction.medicine.name}` });
  sendSuccess(res, { statusCode: 201, message: 'Medicine restocked successfully', data: transaction });
});

const getTransactions = asyncHandler(async (req, res) => {
  const result = await service.listTransactions(req.query);
  sendSuccess(res, {
    message: 'Pharmacy transactions retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

module.exports = { getLowStock, getExpired, dispense, restock, getTransactions };
