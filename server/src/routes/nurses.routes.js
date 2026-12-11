const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/nurses.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getNurses);
router.get('/:id/assigned-patients', controller.getAssignedPatients);
router.get('/:id', controller.getNurse);

router.post(
  '/',
  authorize('SUPER_ADMIN'),
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('email').isEmail().withMessage('A valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  controller.createNurse
);

router.put('/:id', authorize('SUPER_ADMIN'), controller.updateNurse);
router.delete('/:id', authorize('SUPER_ADMIN'), controller.deleteNurse);

module.exports = router;
