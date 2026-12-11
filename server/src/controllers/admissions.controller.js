const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/admissions.service');
const { logAction } = require('../services/auditLog.service');

const getAdmissions = asyncHandler(async (req, res) => {
  const result = await service.listAdmissions(req.query);
  sendSuccess(res, {
    message: 'Admissions retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getAdmission = asyncHandler(async (req, res) => {
  const admission = await service.getAdmissionById(req.params.id);
  sendSuccess(res, { message: 'Admission retrieved', data: admission });
});

const createAdmission = asyncHandler(async (req, res) => {
  const admission = await service.createAdmission(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Admission', entityId: admission.id, description: `Admitted patient ${admission.patient.firstName} ${admission.patient.lastName} (${admission.admissionCode})` });
  sendSuccess(res, { statusCode: 201, message: 'Patient admitted successfully', data: admission });
});

const transferAdmission = asyncHandler(async (req, res) => {
  const admission = await service.transferAdmission(req.params.id, req.body);
  await logAction({ userId: req.user.id, action: 'TRANSFER', entity: 'Admission', entityId: admission.id, description: `Transferred admission ${admission.admissionCode}` });
  sendSuccess(res, { message: 'Patient transferred successfully', data: admission });
});

const dischargePatient = asyncHandler(async (req, res) => {
  const admission = await service.dischargePatient(req.params.id, req.body);
  await logAction({ userId: req.user.id, action: 'DISCHARGE', entity: 'Admission', entityId: admission.id, description: `Discharged patient from admission ${admission.admissionCode}` });
  sendSuccess(res, { message: 'Patient discharged successfully', data: admission });
});

const addNursingNote = asyncHandler(async (req, res) => {
  const note = await service.addNursingNote(req.params.id, req.body, req.user.id);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'NursingNote', entityId: note.id, description: `Added nursing note for admission ${req.params.id}` });
  sendSuccess(res, { statusCode: 201, message: 'Nursing note added successfully', data: note });
});

module.exports = { getAdmissions, getAdmission, createAdmission, transferAdmission, dischargePatient, addNursingNote };
