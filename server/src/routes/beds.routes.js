const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/beds.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getBeds);
router.get('/:id', controller.getBed);

router.post(
  '/',
  authorize('SUPER_ADMIN'),
  [body('wardId').notEmpty().withMessage('Ward is required'), body('bedNumber').trim().notEmpty().withMessage('Bed number is required')],
  validate,
  controller.createBed
);

router.put('/:id', authorize('SUPER_ADMIN'), controller.updateBed);

router.patch(
  '/:id/status',
  authorize('SUPER_ADMIN', 'ADMIN', 'NURSE'),
  [body('status').isIn(['AVAILABLE', 'OCCUPIED', 'MAINTENANCE', 'RESERVED']).withMessage('Invalid status')],
  validate,
  controller.updateStatus
);

router.delete('/:id', authorize('SUPER_ADMIN'), controller.deleteBed);

module.exports = router;
