import { body, validationResult } from 'express-validator';

export const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg, errors: errors.array().map(({ path, msg }) => ({ field: path, message: msg })) });
  next();
};
export const registrationRules = [
  body('name').trim().notEmpty().withMessage('Enter your name.').isLength({ max: 80 }).withMessage('Name must be 80 characters or fewer.'),
  body('email').trim().isEmail().withMessage('Enter a valid email address.'),
  body('password').isLength({ min: 8 }).withMessage('Password must contain at least 8 characters.')
];
export const loginRules = [body('email').trim().isEmail().withMessage('Enter a valid email address.'), body('password').notEmpty().withMessage('Enter your password.')];
export const tableRules = [
  body('tableNumber').isInt({ min: 1 }).withMessage('Table number must be a positive whole number.'),
  body('capacity').isInt({ min: 1, max: 20 }).withMessage('Capacity must be between 1 and 20.'),
  body('area').optional().isIn(['Dining room', 'Patio', 'Window']).withMessage('Choose a valid table area.'),
  body('status').optional().isIn(['Available', 'Maintenance']).withMessage('Choose a valid table status.')
];
export const reservationRules = [
  body('table').isMongoId().withMessage('Choose a valid table.'),
  body('date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Choose a valid date.'),
  body('timeSlot').isIn(['12:00', '13:30', '17:30', '19:00', '20:30']).withMessage('Choose a valid time.'),
  body('guests').isInt({ min: 1, max: 20 }).withMessage('Party size must be between 1 and 20.'),
  body('occasion').optional().isString().isLength({ max: 120 }).withMessage('Occasion must be 120 characters or fewer.')
];
export const statusRules = [body('status').isIn(['Confirmed', 'Rejected', 'Cancelled', 'Completed']).withMessage('Choose a valid reservation status.')];
