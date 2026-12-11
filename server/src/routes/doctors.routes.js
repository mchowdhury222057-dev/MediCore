const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/doctors.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getDoctors);
router.get('/:id/dashboard', controller.getDoctorDashboard);
router.get('/:id', controller.getDoctor);

router.post(
  '/',
  authorize('SUPER_ADMIN'),
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('email').isEmail().withMessage('A valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('specialization').trim().notEmpty().withMessage('Specialization is required'),
    body('licenseNumber').trim().notEmpty().withMessage('License number is required'),
  ],
  validate,
  controller.createDoctor
);

router.put('/:id', authorize('SUPER_ADMIN'), controller.updateDoctor);
router.delete('/:id', authorize('SUPER_ADMIN'), controller.deleteDoctor);

module.exports = router;
