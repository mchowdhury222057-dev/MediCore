const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/appointments.service');
const { logAction } = require('../services/auditLog.service');

const getAppointments = asyncHandler(async (req, res) => {
  const result = await service.listAppointments(req.query);
  sendSuccess(res, {
    message: 'Appointments retrieved',
    data: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
  });
});

const getAppointment = asyncHandler(async (req, res) => {
  const appointment = await service.getAppointmentById(req.params.id);
  sendSuccess(res, { message: 'Appointment retrieved', data: appointment });
});

const createAppointment = asyncHandler(async (req, res) => {
  const appointment = await service.createAppointment(req.body, req.user.id);
  await logAction({ userId: req.user.id, action: 'CREATE', entity: 'Appointment', entityId: appointment.id, description: `Booked appointment ${appointment.appointmentCode}` });
  sendSuccess(res, { statusCode: 201, message: 'Appointment booked successfully', data: appointment });
});

const updateAppointment = asyncHandler(async (req, res) => {
  const appointment = await service.updateAppointment(req.params.id, req.body);
  await logAction({ userId: req.user.id, action: 'UPDATE', entity: 'Appointment', entityId: appointment.id, description: `Updated appointment ${appointment.appointmentCode}` });
  sendSuccess(res, { message: 'Appointment updated successfully', data: appointment });
});

const updateStatus = asyncHandler(async (req, res) => {
  const appointment = await service.updateStatus(req.params.id, req.body.status, req.user.id);
  sendSuccess(res, { message: 'Appointment status updated', data: appointment });
});

const deleteAppointment = asyncHandler(async (req, res) => {
  await service.deleteAppointment(req.params.id);
  await logAction({ userId: req.user.id, action: 'DELETE', entity: 'Appointment', entityId: req.params.id, description: 'Deleted an appointment' });
  sendSuccess(res, { message: 'Appointment deleted successfully' });
});

module.exports = { getAppointments, getAppointment, createAppointment, updateAppointment, updateStatus, deleteAppointment };
