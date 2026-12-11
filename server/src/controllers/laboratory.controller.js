const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/laboratory.service');
const { logAction } = require('../services/auditLog.service');

const getTests = asyncHandler(async (req, res) => {
  const tests = await service.listTests(req.query);
  sendSuccess(res, { message: 'Laboratory tests retrieved', data: tests });
});

const createTest = asyncHandler(async (req, res) => {
  const test = await service.createTest(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'LaboratoryTest', entityId: test.id, description: `Added lab test ${test.name}` });
  sendSuccess(res, { statusCode: 201, message: 'Laboratory test created successfully', data: test });
});

const updateTest = asyncHandler(async (req, res) => {
  const test = await service.updateTest(req.params.id, req.body);
  sendSuccess(res, { message: 'Laboratory test updated successfully', data: test });
});

const deleteTest = asyncHandler(async (req, res) => {
  await service.deleteTest(req.params.id);
  sendSuccess(res, { message: 'Laboratory test deleted successfully' });
});

const getResults = asyncHandler(async (req, res) => {
  const result = await service.listResults(req.query);
  sendSuccess(res, {
    message: 'Lab results retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getResult = asyncHandler(async (req, res) => {
  const result = await service.getResultById(req.params.id);
  sendSuccess(res, { message: 'Lab result retrieved', data: result });
});

const requestTest = asyncHandler(async (req, res) => {
  const result = await service.requestTest(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'LabResult', entityId: result.id, description: `Requested ${result.laboratoryTest.name} for patient ${result.patientId}` });
  sendSuccess(res, { statusCode: 201, message: 'Laboratory test requested successfully', data: result });
});

const updateResult = asyncHandler(async (req, res) => {
  const result = await service.updateResult(req.params.id, req.body, req.user.id);
  await logAction({ userId: req.user.id, action: 'UPDATE', entity: 'LabResult', entityId: result.id, description: `Updated lab result status to ${result.status}` });
  sendSuccess(res, { message: 'Lab result updated successfully', data: result });
});

module.exports = { getTests, createTest, updateTest, deleteTest, getResults, getResult, requestTest, updateResult };
