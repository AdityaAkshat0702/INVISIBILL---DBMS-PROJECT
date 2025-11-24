const express = require('express');
const router = express.Router();
const pool = require('../config/db.config');
require('dotenv').config();

// Development-only debug endpoint to list duplicate subscriptions per user
// Enabled when ADMIN_DEBUG=1 or when ADMIN_DEBUG_SECRET matches ?secret= on the request
router.get('/duplicates', async (req, res) => {
  const enabled = process.env.ADMIN_DEBUG === '1';
  const secret = process.env.ADMIN_DEBUG_SECRET || '';
  const provided = req.query.secret || '';
  if (!enabled && provided !== secret) return res.status(403).json({ message: 'Debug endpoints disabled' });

  try {
    const [rows] = await pool.query(`
      SELECT user_id, name, COUNT(*) AS cnt
      FROM subscriptions
      GROUP BY user_id, name
      HAVING COUNT(*) > 1
      ORDER BY cnt DESC
      LIMIT 200
    `);
    return res.json({ duplicates: rows });
  } catch (err) {
    console.error('debug duplicates error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
