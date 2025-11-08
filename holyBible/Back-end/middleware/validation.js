const { validationResult } = require('express-validator');

// Check for validation errors
exports.handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(error => ({
        field: error.param,
        message: error.msg
      }))
    });
  }
  
  next();
};

// Validation rules
exports.authValidation = {
  register: [
    require('express-validator').body('firstName')
      .notEmpty().withMessage('First name is required')
      .isLength({ min: 2, max: 50 }).withMessage('First name must be between 2 and 50 characters')
      .trim(),
    
    require('express-validator').body('lastName')
      .notEmpty().withMessage('Last name is required')
      .isLength({ min: 2, max: 50 }).withMessage('Last name must be between 2 and 50 characters')
      .trim(),
    
    require('express-validator').body('email')
      .isEmail().withMessage('Please include a valid email')
      .normalizeEmail(),
    
    require('express-validator').body('password')
      .isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
      .matches(/\d/).withMessage('Password must contain at least one number'),
    
    require('express-validator').body('preferredLanguage')
      .optional()
      .isIn(['en', 'am']).withMessage('Preferred language must be either "en" or "am"')
  ],
  
  login: [
    require('express-validator').body('email')
      .isEmail().withMessage('Please include a valid email')
      .normalizeEmail(),
    
    require('express-validator').body('password')
      .notEmpty().withMessage('Password is required')
  ]
};