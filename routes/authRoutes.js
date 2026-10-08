const express = require('express');
const router = express.Router();
const {
  registerAdmin,
  loginAdmin,
  getMe,
  initiateGoogleAuth,
  handleGoogleCallback
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

// Local Authentication Endpoints
router.post('/register', registerAdmin);
router.post('/login', loginAdmin);
router.get('/me', protect, getMe);

// Google OAuth Endpoints
router.get('/google', initiateGoogleAuth);
router.get('/google/callback', handleGoogleCallback);

module.exports = router;
