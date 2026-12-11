const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/medicines.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/categories', controller.getCategories);
router.post('/categories', authorize('PHARMACIST'), [body('name').trim().notEmpty().withMessage('Category name is required')], validate, controller.createCategory);

router.get('/', controller.getMedicines);
router.get('/:id', controller.getMedicine);

router.post(
  '/',
  authorize('PHARMACIST'),
  [
    body('name').trim().notEmpty().withMessage('Medicine name is required'),
    body('unitPrice').isFloat({ min: 0 }).withMessage('Unit price must be a positive number'),
    body('expiryDate').isISO8601().withMessage('A valid expiry date is required'),
    body('stockQuantity').optional().isInt({ min: 0 }).withMessage('Stock quantity cannot be negative'),
  ],
  validate,
  controller.createMedicine
);

router.put('/:id', authorize('PHARMACIST'), controller.updateMedicine);
router.delete('/:id', authorize('PHARMACIST', 'SUPER_ADMIN'), controller.deleteMedicine);

module.exports = router;
