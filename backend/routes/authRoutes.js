const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Helper to short-circuit on validation errors
const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: errors.array()[0].msg, errors: errors.array() });
  }
  next();
};

// -----------------------------------------------------------------------
// POST /api/auth/login
// Public. Authenticates a user by email/password and returns a JWT.
// -----------------------------------------------------------------------
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('A valid email is required').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      // Explicitly select password since schema excludes it by default
      const user = await User.findOne({ email }).select('+password');
      if (!user || !user.isActive) {
        return res.status(401).json({ success: false, message: 'Invalid email or password.' });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Invalid email or password.' });
      }

      const token = generateToken(user);
      res.status(200).json({
        success: true,
        token,
        user: user.toSafeObject(),
      });
    } catch (err) {
      next(err);
    }
  }
);

// -----------------------------------------------------------------------
// GET /api/auth/me
// Protected. Returns the currently authenticated user's profile.
// Useful for the frontend to verify a stored token / restore session.
// -----------------------------------------------------------------------
router.get('/me', verifyToken, (req, res) => {
  res.status(200).json({ success: true, user: req.user.toSafeObject() });
});

// -----------------------------------------------------------------------
// POST /api/auth/register
// Admin-only. Creates new teacher or admin accounts.
// (Kept under /auth for simplicity; functionally an admin user-management action.)
// -----------------------------------------------------------------------
router.post(
  '/register',
  verifyToken,
  authorizeRoles('admin'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('A valid email is required').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').isIn(['teacher', 'admin']).withMessage('Role must be teacher or admin'),
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { name, email, password, role, department } = req.body;

      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({ success: false, message: 'A user with this email already exists.' });
      }

      const user = await User.create({ name, email, password, role, department });
      res.status(201).json({ success: true, user: user.toSafeObject() });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
