const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/prescriptions.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getPrescriptions);
router.get('/:id', controller.getPrescription);

router.post(
  '/',
  authorize('DOCTOR'),
  [
    body('patientId').notEmpty().withMessage('Patient is required'),
    body('doctorId').notEmpty().withMessage('Doctor is required'),
    body('items').isArray({ min: 1 }).withMessage('At least one medicine item is required'),
  ],
  validate,
  controller.createPrescription
);

router.put('/:id', authorize('DOCTOR'), controller.updatePrescription);

router.patch(
  '/:id/status',
  authorize('DOCTOR', 'PHARMACIST'),
  [body('status').isIn(['ACTIVE', 'COMPLETED', 'CANCELLED']).withMessage('Invalid status')],
  validate,
  controller.updateStatus
);

module.exports = router;
