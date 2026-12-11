const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/appointments.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getAppointments);
router.get('/:id', controller.getAppointment);

router.post(
  '/',
  authorize('ADMIN', 'DOCTOR'),
  [
    body('patientId').notEmpty().withMessage('Patient is required'),
    body('doctorId').notEmpty().withMessage('Doctor is required'),
    body('departmentId').notEmpty().withMessage('Department is required'),
    body('appointmentDate').isISO8601().withMessage('A valid appointment date is required'),
    body('appointmentTime').matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Time must be in HH:MM format'),
  ],
  validate,
  controller.createAppointment
);

router.put('/:id', authorize('ADMIN', 'DOCTOR'), controller.updateAppointment);

router.patch(
  '/:id/status',
  authorize('ADMIN', 'DOCTOR'),
  [body('status').isIn(['SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).withMessage('Invalid status')],
  validate,
  controller.updateStatus
);

router.delete('/:id', authorize('ADMIN'), controller.deleteAppointment);

module.exports = router;
