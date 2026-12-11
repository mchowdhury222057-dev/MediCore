const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/nurses.service');
const { logAction } = require('../services/auditLog.service');

const getNurses = asyncHandler(async (req, res) => {
  const result = await service.listNurses(req.query);
  sendSuccess(res, {
    message: 'Nurses retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getNurse = asyncHandler(async (req, res) => {
  const nurse = await service.getNurseById(req.params.id);
  sendSuccess(res, { message: 'Nurse retrieved', data: nurse });
});

const getAssignedPatients = asyncHandler(async (req, res) => {
  const patients = await service.getAssignedPatients(req.params.id);
  sendSuccess(res, { message: 'Assigned patients retrieved', data: patients });
});

const createNurse = asyncHandler(async (req, res) => {
  const nurse = await service.createNurse(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Nurse', entityId: nurse.id, description: `Added nurse ${nurse.firstName} ${nurse.lastName}` });
  sendSuccess(res, { statusCode: 201, message: 'Nurse added successfully', data: nurse });
});

const updateNurse = asyncHandler(async (req, res) => {
  const nurse = await service.updateNurse(req.params.id, req.body);
  await logAction({ userId: req.user.id, action: 'UPDATE', entity: 'Nurse', entityId: nurse.id, description: `Updated nurse ${nurse.nurseCode}` });
  sendSuccess(res, { message: 'Nurse updated successfully', data: nurse });
});

const deleteNurse = asyncHandler(async (req, res) => {
  await service.deleteNurse(req.params.id);
  await logAction({ userId: req.user.id, action: 'DELETE', entity: 'Nurse', entityId: req.params.id, description: 'Removed a nurse' });
  sendSuccess(res, { message: 'Nurse removed successfully' });
});

module.exports = { getNurses, getNurse, getAssignedPatients, createNurse, updateNurse, deleteNurse };
