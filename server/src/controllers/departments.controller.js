const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/departments.service');
const { logAction } = require('../services/auditLog.service');

const getDepartments = asyncHandler(async (req, res) => {
  const departments = await service.listDepartments(req.query);
  sendSuccess(res, { message: 'Departments retrieved', data: departments });
});

const getDepartment = asyncHandler(async (req, res) => {
  const department = await service.getDepartmentById(req.params.id);
  sendSuccess(res, { message: 'Department retrieved', data: department });
});

const createDepartment = asyncHandler(async (req, res) => {
  const department = await service.createDepartment(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Department', entityId: department.id, description: `Created department ${department.name}` });
  sendSuccess(res, { statusCode: 201, message: 'Department created successfully', data: department });
});

const updateDepartment = asyncHandler(async (req, res) => {
  const department = await service.updateDepartment(req.params.id, req.body);
  await logAction({ userId: req.user.id, action: 'UPDATE', entity: 'Department', entityId: department.id, description: `Updated department ${department.name}` });
  sendSuccess(res, { message: 'Department updated successfully', data: department });
});

const deleteDepartment = asyncHandler(async (req, res) => {
  await service.deleteDepartment(req.params.id);
  await logAction({ userId: req.user.id, action: 'DELETE', entity: 'Department', entityId: req.params.id, description: 'Deleted a department' });
  sendSuccess(res, { message: 'Department deleted successfully' });
});

module.exports = { getDepartments, getDepartment, createDepartment, updateDepartment, deleteDepartment };
