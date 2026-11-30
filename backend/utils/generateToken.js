const jwt = require('jsonwebtoken');

// Signs a JWT containing the user's id and role.
// Keeping the payload minimal reduces token size and avoids leaking stale data.
const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
};

module.exports = generateToken;
