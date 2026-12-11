const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/users.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

const ROLES = ['SUPER_ADMIN', 'ADMIN', 'DOCTOR', 'NURSE', 'PHARMACIST', 'LAB_TECHNICIAN', 'ACCOUNTANT'];

router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN'), controller.getUsers);
router.get('/:id', authorize('SUPER_ADMIN'), controller.getUser);

router.post(
  '/',
  authorize('SUPER_ADMIN'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('A valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').isIn(ROLES).withMessage('Invalid role'),
  ],
  validate,
  controller.createUser
);

router.put(
  '/:id',
  authorize('SUPER_ADMIN'),
  [
    body('email').optional().isEmail().withMessage('A valid email is required'),
    body('role').optional().isIn(ROLES).withMessage('Invalid role'),
    body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  controller.updateUser
);

router.delete('/:id', authorize('SUPER_ADMIN'), controller.deleteUser);

module.exports = router;
