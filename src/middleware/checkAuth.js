const jwt = require('jsonwebtoken');
require('dotenv').config();

module.exports = function (req, res, next) {
  // Accept token from Authorization header or from query param (for EventSource fallback)
  const authHeader = req.headers.authorization || req.headers.Authorization;
  let token = null;
  if (authHeader) {
    const parts = authHeader.split(' ');
    token = parts.length === 2 ? parts[1] : parts[0];
  }
  if (!token && req.query && req.query.token) token = req.query.token;
  if (!token) return res.status(401).json({ message: 'Missing token' });
  if (!token) return res.status(401).json({ message: 'Missing token' });

  try {
  const payload = jwt.verify(token, process.env.JWT_SECRET || 'change_this_secret');
    req.user = payload;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};
