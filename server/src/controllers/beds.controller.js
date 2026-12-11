const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/beds.service');
const { logAction } = require('../services/auditLog.service');

const getBeds = asyncHandler(async (req, res) => {
  const beds = await service.listBeds(req.query);
  sendSuccess(res, { message: 'Beds retrieved', data: beds });
});

const getBed = asyncHandler(async (req, res) => {
  const bed = await service.getBedById(req.params.id);
  sendSuccess(res, { message: 'Bed retrieved', data: bed });
});

const createBed = asyncHandler(async (req, res) => {
  const bed = await service.createBed(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Bed', entityId: bed.id, description: `Added bed ${bed.bedNumber} to ${bed.ward.name}` });
  sendSuccess(res, { statusCode: 201, message: 'Bed added successfully', data: bed });
});

const updateBed = asyncHandler(async (req, res) => {
  const bed = await service.updateBed(req.params.id, req.body);
  sendSuccess(res, { message: 'Bed updated successfully', data: bed });
});

const updateStatus = asyncHandler(async (req, res) => {
  const bed = await service.updateBedStatus(req.params.id, req.body.status);
  sendSuccess(res, { message: 'Bed status updated successfully', data: bed });
});

const deleteBed = asyncHandler(async (req, res) => {
  await service.deleteBed(req.params.id);
  sendSuccess(res, { message: 'Bed deleted successfully' });
});

module.exports = { getBeds, getBed, createBed, updateBed, updateStatus, deleteBed };
