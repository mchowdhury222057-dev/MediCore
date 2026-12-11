const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/departments.controller');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getDepartments);
router.get('/:id', controller.getDepartment);

router.post(
  '/',
  authorize('SUPER_ADMIN'),
  [body('name').trim().notEmpty().withMessage('Department name is required')],
  validate,
  controller.createDepartment
);

router.put('/:id', authorize('SUPER_ADMIN'), controller.updateDepartment);
router.delete('/:id', authorize('SUPER_ADMIN'), controller.deleteDepartment);

module.exports = router;
