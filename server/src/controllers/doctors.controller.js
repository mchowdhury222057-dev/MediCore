const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/doctors.service');
const { logAction } = require('../services/auditLog.service');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

const getDoctors = asyncHandler(async (req, res) => {
  const result = await service.listDoctors(req.query);
  sendSuccess(res, {
    message: 'Doctors retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getDoctor = asyncHandler(async (req, res) => {
  const doctor = await service.getDoctorById(req.params.id);
  sendSuccess(res, { message: 'Doctor retrieved', data: doctor });
});

const getDoctorDashboard = asyncHandler(async (req, res) => {
  const doctorId = req.params.id === 'me' ? (await requireDoctorId(req)) : req.params.id;
  const dashboard = await service.getDoctorDashboard(doctorId);
  sendSuccess(res, { message: 'Doctor dashboard retrieved', data: dashboard });
});

async function requireDoctorId(req) {
  const doctor = await prisma.doctor.findUnique({ where: { userId: req.user.id } });
  if (!doctor) throw ApiError.notFound('Doctor profile not found for this account');
  return doctor.id;
}

const createDoctor = asyncHandler(async (req, res) => {
  const doctor = await service.createDoctor(req.body);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Doctor', entityId: doctor.id, description: `Added doctor ${doctor.firstName} ${doctor.lastName}` });
  sendSuccess(res, { statusCode: 201, message: 'Doctor added successfully', data: doctor });
});

const updateDoctor = asyncHandler(async (req, res) => {
  const doctor = await service.updateDoctor(req.params.id, req.body);
  await logAction({ userId: req.user.id, action: 'UPDATE', entity: 'Doctor', entityId: doctor.id, description: `Updated doctor ${doctor.doctorCode}` });
  sendSuccess(res, { message: 'Doctor updated successfully', data: doctor });
});

const deleteDoctor = asyncHandler(async (req, res) => {
  await service.deleteDoctor(req.params.id);
  await logAction({ userId: req.user.id, action: 'DELETE', entity: 'Doctor', entityId: req.params.id, description: 'Removed a doctor' });
  sendSuccess(res, { message: 'Doctor removed successfully' });
});

module.exports = { getDoctors, getDoctor, getDoctorDashboard, createDoctor, updateDoctor, deleteDoctor };
