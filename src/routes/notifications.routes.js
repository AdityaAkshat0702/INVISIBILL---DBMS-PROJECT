const express = require('express');
const router = express.Router();
const pool = require('../config/db.config');
const checkAuth = require('../middleware/checkAuth');

// GET /api/notifications - get notifications for logged in user
router.get('/', checkAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query('SELECT id, subscription_id, type, message, date_sent, is_read FROM notifications WHERE user_id = ? ORDER BY date_sent DESC', [userId]);
    res.json({ notifications: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
