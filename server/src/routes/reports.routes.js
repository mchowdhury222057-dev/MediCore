const express = require('express');
const controller = require('../controllers/reports.controller');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/dashboard', controller.getDashboard);
router.get('/patients', controller.getPatientsReport);
router.get('/appointments', controller.getAppointmentsReport);
router.get('/revenue', controller.getRevenueReport);
router.get('/bed-occupancy', controller.getBedOccupancyReport);
router.get('/pharmacy', controller.getPharmacyReport);
router.get('/laboratory', controller.getLaboratoryReport);

module.exports = router;
