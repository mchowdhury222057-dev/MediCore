const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/wards.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

const WARD_TYPES = ['GENERAL', 'ICU', 'PRIVATE', 'SEMI_PRIVATE', 'EMERGENCY', 'PEDIATRIC', 'MATERNITY'];

router.get('/', controller.getWards);
router.get('/:id', controller.getWard);

router.post(
  '/',
  authorize('SUPER_ADMIN'),
  [
    body('name').trim().notEmpty().withMessage('Ward name is required'),
    body('wardType').isIn(WARD_TYPES).withMessage('Invalid ward type'),
    body('capacity').isInt({ min: 1 }).withMessage('Capacity must be at least 1'),
  ],
  validate,
  controller.createWard
);

router.put('/:id', authorize('SUPER_ADMIN'), controller.updateWard);
router.delete('/:id', authorize('SUPER_ADMIN'), controller.deleteWard);

module.exports = router;
