const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/medicalRecords.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getMedicalRecords);
router.get('/:id', controller.getMedicalRecord);

router.post(
  '/',
  authorize('DOCTOR'),
  [
    body('patientId').notEmpty().withMessage('Patient is required'),
    body('doctorId').notEmpty().withMessage('Doctor is required'),
    body('diagnosis').trim().notEmpty().withMessage('Diagnosis is required'),
  ],
  validate,
  controller.createMedicalRecord
);

router.put('/:id', authorize('DOCTOR'), controller.updateMedicalRecord);

module.exports = router;
