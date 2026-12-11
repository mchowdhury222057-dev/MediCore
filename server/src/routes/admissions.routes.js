const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/admissions.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getAdmissions);
router.get('/:id', controller.getAdmission);

router.post(
  '/',
  authorize('ADMIN', 'DOCTOR'),
  [
    body('patientId').notEmpty().withMessage('Patient is required'),
    body('doctorId').notEmpty().withMessage('Doctor is required'),
    body('wardId').notEmpty().withMessage('Ward is required'),
    body('bedId').notEmpty().withMessage('Bed is required'),
  ],
  validate,
  controller.createAdmission
);

router.put(
  '/:id',
  authorize('ADMIN', 'DOCTOR'),
  [body('wardId').notEmpty().withMessage('Ward is required'), body('bedId').notEmpty().withMessage('Bed is required')],
  validate,
  controller.transferAdmission
);

router.patch('/:id/discharge', authorize('ADMIN', 'DOCTOR'), controller.dischargePatient);

router.post('/:id/nursing-notes', authorize('NURSE'), controller.addNursingNote);

module.exports = router;
