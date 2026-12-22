const express = require('express');
const {
  signup,
  login,
  getMe,
  searchUsers,
  getUserProfile,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', protect, getMe);
router.get('/users/search', searchUsers);
router.get('/users/:id', getUserProfile);

module.exports = router;
