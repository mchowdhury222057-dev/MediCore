const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/reports.service');

const getDashboard = asyncHandler(async (req, res) => {
  const data = await service.getDashboard();
  sendSuccess(res, { message: 'Dashboard data retrieved', data });
});

const getPatientsReport = asyncHandler(async (req, res) => {
  const data = await service.getPatientsReport(req.query);
  sendSuccess(res, { message: 'Patients report retrieved', data });
});

const getAppointmentsReport = asyncHandler(async (req, res) => {
  const data = await service.getAppointmentsReport(req.query);
  sendSuccess(res, { message: 'Appointments report retrieved', data });
});

const getRevenueReport = asyncHandler(async (req, res) => {
  const data = await service.getRevenueReport(req.query);
  sendSuccess(res, { message: 'Revenue report retrieved', data });
});

const getBedOccupancyReport = asyncHandler(async (req, res) => {
  const data = await service.getBedOccupancyReport();
  sendSuccess(res, { message: 'Bed occupancy report retrieved', data });
});

const getPharmacyReport = asyncHandler(async (req, res) => {
  const data = await service.getPharmacyReport();
  sendSuccess(res, { message: 'Pharmacy report retrieved', data });
});

const getLaboratoryReport = asyncHandler(async (req, res) => {
  const data = await service.getLaboratoryReport(req.query);
  sendSuccess(res, { message: 'Laboratory report retrieved', data });
});

module.exports = {
  getDashboard,
  getPatientsReport,
  getAppointmentsReport,
  getRevenueReport,
  getBedOccupancyReport,
  getPharmacyReport,
  getLaboratoryReport,
};
