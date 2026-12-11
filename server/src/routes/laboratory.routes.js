const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/laboratory.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/tests', controller.getTests);
router.post(
  '/tests',
  authorize('LAB_TECHNICIAN', 'SUPER_ADMIN'),
  [
    body('name').trim().notEmpty().withMessage('Test name is required'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  ],
  validate,
  controller.createTest
);
router.put('/tests/:id', authorize('LAB_TECHNICIAN', 'SUPER_ADMIN'), controller.updateTest);
router.delete('/tests/:id', authorize('LAB_TECHNICIAN', 'SUPER_ADMIN'), controller.deleteTest);

router.get('/results', controller.getResults);
router.get('/results/:id', controller.getResult);
router.post(
  '/results',
  authorize('DOCTOR'),
  [
    body('patientId').notEmpty().withMessage('Patient is required'),
    body('doctorId').notEmpty().withMessage('Doctor is required'),
    body('laboratoryTestId').notEmpty().withMessage('Laboratory test is required'),
  ],
  validate,
  controller.requestTest
);
router.put(
  '/results/:id',
  authorize('LAB_TECHNICIAN'),
  [body('status').optional().isIn(['REQUESTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).withMessage('Invalid status')],
  validate,
  controller.updateResult
);

module.exports = router;
