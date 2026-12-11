const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/medicalRecords.service');
const { logAction } = require('../services/auditLog.service');

const getMedicalRecords = asyncHandler(async (req, res) => {
  const result = await service.listMedicalRecords(req.query);
  sendSuccess(res, {
    message: 'Medical records retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getMedicalRecord = asyncHandler(async (req, res) => {
  const record = await service.getMedicalRecordById(req.params.id);
  sendSuccess(res, { message: 'Medical record retrieved', data: record });
});

const createMedicalRecord = asyncHandler(async (req, res) => {
  const record = await service.createMedicalRecord(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'MedicalRecord', entityId: record.id, description: `Created medical record for patient ${record.patientId}` });
  sendSuccess(res, { statusCode: 201, message: 'Medical record created successfully', data: record });
});

const updateMedicalRecord = asyncHandler(async (req, res) => {
  const record = await service.updateMedicalRecord(req.params.id, req.body);
  await logAction({ userId: req.user.id, action: 'UPDATE', entity: 'MedicalRecord', entityId: record.id, description: 'Updated a medical record' });
  sendSuccess(res, { message: 'Medical record updated successfully', data: record });
});

module.exports = { getMedicalRecords, getMedicalRecord, createMedicalRecord, updateMedicalRecord };
