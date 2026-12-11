const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/payments.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getPayments);
router.get('/:id', controller.getPayment);

router.post(
  '/',
  authorize('ADMIN', 'ACCOUNTANT'),
  [
    body('invoiceId').notEmpty().withMessage('Invoice is required'),
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than zero'),
    body('paymentMethod').isIn(['CASH', 'CARD', 'MOBILE_BANKING', 'BANK_TRANSFER']).withMessage('Invalid payment method'),
  ],
  validate,
  controller.createPayment
);

module.exports = router;
