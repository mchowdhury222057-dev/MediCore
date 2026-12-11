const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/patients.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

const WRITE_ROLES = ['ADMIN'];

router.get('/', controller.getPatients);
router.get('/:id', controller.getPatient);
router.get('/:id/history', controller.getPatientHistory);

router.post(
  '/',
  authorize(...WRITE_ROLES),
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('dateOfBirth').isISO8601().withMessage('A valid date of birth is required'),
    body('gender').isIn(['MALE', 'FEMALE', 'OTHER']).withMessage('Invalid gender'),
    body('email').optional({ checkFalsy: true }).isEmail().withMessage('Invalid email format'),
    body('phone').optional({ checkFalsy: true }).isMobilePhone('any').withMessage('Invalid phone number'),
  ],
  validate,
  controller.createPatient
);

router.put(
  '/:id',
  authorize(...WRITE_ROLES),
  [
    body('dateOfBirth').optional().isISO8601().withMessage('A valid date of birth is required'),
    body('gender').optional().isIn(['MALE', 'FEMALE', 'OTHER']).withMessage('Invalid gender'),
    body('email').optional({ checkFalsy: true }).isEmail().withMessage('Invalid email format'),
  ],
  validate,
  controller.updatePatient
);

router.delete('/:id', authorize(...WRITE_ROLES), controller.deletePatient);

module.exports = router;
