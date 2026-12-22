const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Post = require('../models/Post');

const generateToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Compute aggregate stats for a user directly from the posts collection.
 */
const getUserStats = async (userId) => {
  const objectId = new mongoose.Types.ObjectId(userId);
  const [result] = await Post.aggregate([
    { $match: { user: objectId } },
    {
      $group: {
        _id: '$user',
        postsCount: { $sum: 1 },
        totalLikes: { $sum: { $size: { $ifNull: ['$likes', []] } } },
        totalComments: { $sum: { $size: { $ifNull: ['$comments', []] } } },
      },
    },
  ]);

  return {
    postsCount: result?.postsCount || 0,
    totalLikes: result?.totalLikes || 0,
    totalComments: result?.totalComments || 0,
  };
};

/**
 * @desc    Register a new user
 * @route   POST /api/auth/signup
 * @access  Public
 */
const signup = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !name.trim() || !email || !email.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    if (name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Name must be at least 2 characters long.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
    });

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'Account created successfully!',
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Authenticate user & get JWT
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !email.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = generateToken(user._id);

    res.json({
      success: true,
      message: `Welcome back, ${user.name}!`,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get current authenticated user and stats
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = async (req, res, next) => {
  try {
    const stats = await getUserStats(req.user._id);
    res.json({
      success: true,
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        createdAt: req.user.createdAt,
      },
      stats,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Search users by name or email
 * @route   GET /api/auth/users/search?q=term
 * @access  Public
 */
const searchUsers = async (req, res, next) => {
  try {
    const query = (req.query.q || '').trim();
    if (!query) {
      return res.json({ success: true, users: [] });
    }

    const regex = new RegExp(escapeRegex(query), 'i');
    const users = await User.find({ name: regex })
      .select('name createdAt')
      .limit(8)
      .sort({ name: 1 })
      .lean();

    res.json({ success: true, users });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get public profile & stats for a specific user
 * @route   GET /api/auth/users/:id
 * @access  Public
 */
const getUserProfile = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const user = await User.findById(id).select('name createdAt').lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const stats = await getUserStats(user._id);

    res.json({
      success: true,
      user,
      stats,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  signup,
  login,
  getMe,
  searchUsers,
  getUserProfile,
};
