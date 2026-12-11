const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const patientsService = require('../services/patients.service');
const { logAction } = require('../services/auditLog.service');

const getPatients = asyncHandler(async (req, res) => {
  const { search, gender, page, limit, sortBy, sortOrder } = req.query;
  const result = await patientsService.listPatients({ search, gender, page, limit, sortBy, sortOrder });
  sendSuccess(res, {
    message: 'Patients retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getPatient = asyncHandler(async (req, res) => {
  const patient = await patientsService.getPatientById(req.params.id);
  sendSuccess(res, { message: 'Patient retrieved', data: patient });
});

const getPatientHistory = asyncHandler(async (req, res) => {
  const history = await patientsService.getPatientHistory(req.params.id);
  sendSuccess(res, { message: 'Patient history retrieved', data: history });
});

const createPatient = asyncHandler(async (req, res) => {
  const patient = await patientsService.createPatient(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Patient', entityId: patient.id, description: `Registered patient ${patient.firstName} ${patient.lastName} (${patient.patientCode})` });
  sendSuccess(res, { statusCode: 201, message: 'Patient registered successfully', data: patient });
});

const updatePatient = asyncHandler(async (req, res) => {
  const patient = await patientsService.updatePatient(req.params.id, req.body);
  await logAction({ userId: req.user.id, action: 'UPDATE', entity: 'Patient', entityId: patient.id, description: `Updated patient ${patient.patientCode}` });
  sendSuccess(res, { message: 'Patient updated successfully', data: patient });
});

const deletePatient = asyncHandler(async (req, res) => {
  await patientsService.deletePatient(req.params.id);
  await logAction({ userId: req.user.id, action: 'DELETE', entity: 'Patient', entityId: req.params.id, description: 'Deleted a patient record' });
  sendSuccess(res, { message: 'Patient deleted successfully' });
});

module.exports = { getPatients, getPatient, getPatientHistory, createPatient, updatePatient, deletePatient };
