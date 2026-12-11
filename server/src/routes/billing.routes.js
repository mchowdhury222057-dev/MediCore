const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/billing.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getInvoices);
router.get('/:id', controller.getInvoice);

router.post(
  '/',
  authorize('ADMIN', 'ACCOUNTANT'),
  [
    body('patientId').notEmpty().withMessage('Patient is required'),
    body('items').isArray({ min: 1 }).withMessage('At least one invoice item is required'),
  ],
  validate,
  controller.createInvoice
);

router.put('/:id', authorize('ADMIN', 'ACCOUNTANT'), controller.updateInvoice);

router.patch(
  '/:id/status',
  authorize('ADMIN', 'ACCOUNTANT'),
  [body('status').isIn(['PENDING', 'PARTIAL', 'PAID', 'CANCELLED']).withMessage('Invalid status')],
  validate,
  controller.updateStatus
);

module.exports = router;
