const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/wards.service');
const { logAction } = require('../services/auditLog.service');

const getWards = asyncHandler(async (req, res) => {
  const wards = await service.listWards();
  sendSuccess(res, { message: 'Wards retrieved', data: wards });
});

const getWard = asyncHandler(async (req, res) => {
  const ward = await service.getWardById(req.params.id);
  sendSuccess(res, { message: 'Ward retrieved', data: ward });
});

const createWard = asyncHandler(async (req, res) => {
  const ward = await service.createWard(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Ward', entityId: ward.id, description: `Created ward ${ward.name}` });
  sendSuccess(res, { statusCode: 201, message: 'Ward created successfully', data: ward });
});

const updateWard = asyncHandler(async (req, res) => {
  const ward = await service.updateWard(req.params.id, req.body);
  sendSuccess(res, { message: 'Ward updated successfully', data: ward });
});

const deleteWard = asyncHandler(async (req, res) => {
  await service.deleteWard(req.params.id);
  sendSuccess(res, { message: 'Ward deleted successfully' });
});

module.exports = { getWards, getWard, createWard, updateWard, deleteWard };
