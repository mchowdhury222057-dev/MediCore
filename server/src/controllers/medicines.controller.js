const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/medicines.service');
const { logAction } = require('../services/auditLog.service');

const getMedicines = asyncHandler(async (req, res) => {
  const result = await service.listMedicines(req.query);
  sendSuccess(res, {
    message: 'Medicines retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getMedicine = asyncHandler(async (req, res) => {
  const medicine = await service.getMedicineById(req.params.id);
  sendSuccess(res, { message: 'Medicine retrieved', data: medicine });
});

const createMedicine = asyncHandler(async (req, res) => {
  const medicine = await service.createMedicine(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Medicine', entityId: medicine.id, description: `Added medicine ${medicine.name}` });
  sendSuccess(res, { statusCode: 201, message: 'Medicine added successfully', data: medicine });
});

const updateMedicine = asyncHandler(async (req, res) => {
  const medicine = await service.updateMedicine(req.params.id, req.body);
  await logAction({ userId: req.user.id, action: 'UPDATE', entity: 'Medicine', entityId: medicine.id, description: `Updated medicine ${medicine.name}` });
  sendSuccess(res, { message: 'Medicine updated successfully', data: medicine });
});

const deleteMedicine = asyncHandler(async (req, res) => {
  await service.deleteMedicine(req.params.id);
  await logAction({ userId: req.user.id, action: 'DELETE', entity: 'Medicine', entityId: req.params.id, description: 'Deleted a medicine' });
  sendSuccess(res, { message: 'Medicine deleted successfully' });
});

const getCategories = asyncHandler(async (req, res) => {
  const categories = await service.listCategories();
  sendSuccess(res, { message: 'Categories retrieved', data: categories });
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await service.createCategory(req.body);
  sendSuccess(res, { statusCode: 201, message: 'Category created successfully', data: category });
});

module.exports = { getMedicines, getMedicine, createMedicine, updateMedicine, deleteMedicine, getCategories, createCategory };
