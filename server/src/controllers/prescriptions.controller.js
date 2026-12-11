const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/prescriptions.service');
const { logAction } = require('../services/auditLog.service');

const getPrescriptions = asyncHandler(async (req, res) => {
  const result = await service.listPrescriptions(req.query);
  sendSuccess(res, {
    message: 'Prescriptions retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getPrescription = asyncHandler(async (req, res) => {
  const prescription = await service.getPrescriptionById(req.params.id);
  sendSuccess(res, { message: 'Prescription retrieved', data: prescription });
});

const createPrescription = asyncHandler(async (req, res) => {
  const prescription = await service.createPrescription(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Prescription', entityId: prescription.id, description: `Created prescription ${prescription.prescriptionCode}` });
  sendSuccess(res, { statusCode: 201, message: 'Prescription created successfully', data: prescription });
});

const updatePrescription = asyncHandler(async (req, res) => {
  const prescription = await service.updatePrescription(req.params.id, req.body);
  sendSuccess(res, { message: 'Prescription updated successfully', data: prescription });
});

const updateStatus = asyncHandler(async (req, res) => {
  const prescription = await service.updatePrescriptionStatus(req.params.id, req.body.status);
  sendSuccess(res, { message: 'Prescription status updated', data: prescription });
});

module.exports = { getPrescriptions, getPrescription, createPrescription, updatePrescription, updateStatus };
