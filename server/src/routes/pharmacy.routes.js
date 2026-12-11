const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/pharmacy.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/low-stock', controller.getLowStock);
router.get('/expired', controller.getExpired);
router.get('/transactions', controller.getTransactions);

router.post(
  '/dispense',
  authorize('PHARMACIST'),
  [
    body('medicineId').notEmpty().withMessage('Medicine is required'),
    body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  ],
  validate,
  controller.dispense
);

router.post(
  '/restock',
  authorize('PHARMACIST'),
  [
    body('medicineId').notEmpty().withMessage('Medicine is required'),
    body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  ],
  validate,
  controller.restock
);

module.exports = router;
