const express = require('express');
const {
  register,
  login,
  getMe,
  updateDetails,
  updatePassword,
  logout
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authValidation, handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// Public routes
router.post('/register', authValidation.register, handleValidationErrors, register);
router.post('/login', authValidation.login, handleValidationErrors, login);

// Protected routes
router.use(protect); // All routes below this middleware are protected

router.get('/me', getMe);
router.put('/updatedetails', updateDetails);
router.put('/updatepassword', updatePassword);
router.get('/logout', logout);

module.exports = router;