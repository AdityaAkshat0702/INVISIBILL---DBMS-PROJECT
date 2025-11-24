const express = require('express');
const router = express.Router();
const checkAuth = require('../middleware/checkAuth');
const checkAdmin = require('../middleware/checkAdmin');
const pool = require('../config/db.config');
const bus = require('../utils/eventBus');
const audit = require('../utils/audit');

router.use(checkAuth);
router.use(checkAdmin);

// Get users with basic subscription summary
router.get('/users', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT u.id as user_id, u.name, u.email, u.is_admin,
        COUNT(s.id) as subscription_count,
        SUM(s.amount) as total_spend
      FROM users u
      LEFT JOIN subscriptions s ON s.user_id = u.id
      GROUP BY u.id
      ORDER BY u.id
    `);
    return res.json({ users: rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Admin: overall stats and analytics useful for dashboards
router.get('/stats', async (req, res) => {
  try {
    const [[{ total_users }]] = await pool.query('SELECT COUNT(*) AS total_users FROM users');

    const [userList] = await pool.query('SELECT id, name, email, is_admin FROM users ORDER BY id');

    const [avgByCategory] = await pool.query(`
      SELECT COALESCE(c.name, 'Uncategorized') AS category, 
             ROUND(AVG(s.amount), 2) AS avg_amount, COUNT(s.id) AS subscription_count
      FROM subscriptions s
      LEFT JOIN categories c ON s.category_id = c.id
      GROUP BY COALESCE(c.name, 'Uncategorized')
      ORDER BY avg_amount DESC
    `);

    const [[{ overall_avg }]] = await pool.query('SELECT ROUND(AVG(amount), 2) AS overall_avg FROM subscriptions');

    const [[{ avg_subscriptions_per_user }]] = await pool.query(`
      SELECT ROUND(AVG(cnt),2) AS avg_subscriptions_per_user FROM (
        SELECT COUNT(*) AS cnt FROM subscriptions GROUP BY user_id
      ) t
    `);

    const [topCategories] = await pool.query(`
      SELECT COALESCE(c.name, 'Uncategorized') AS category, SUM(s.amount) AS total_spend
      FROM subscriptions s
      LEFT JOIN categories c ON s.category_id = c.id
      GROUP BY COALESCE(c.name, 'Uncategorized')
      ORDER BY total_spend DESC LIMIT 10
    `);

    return res.json({
      total_users: total_users || 0,
      users: userList,
      avg_by_category: avgByCategory,
      overall_avg_subscription_amount: overall_avg || 0,
      avg_subscriptions_per_user: avg_subscriptions_per_user || 0,
      top_categories: topCategories
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Create a new admin user (admin-only)
router.post('/create-admin', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'name, email, password required' });
    // create user with is_admin flag
    const bcrypt = require('bcrypt');
    const hashed = await bcrypt.hash(password, 10);
    const [result] = await pool.query('INSERT INTO users (name, email, password, is_admin) VALUES (?, ?, ?, 1)', [name, email, hashed]);
    const created = { id: result.insertId, name, email, is_admin: 1 };
    await audit.record(req.user.id, 'create_admin', 'user', created.id, `created admin ${email}`);
    return res.status(201).json({ admin: created });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Promote an existing user to admin
router.post('/users/:id/promote', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [result] = await pool.query('UPDATE users SET is_admin = 1 WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'User not found' });
    await audit.record(req.user.id, 'promote_user', 'user', id, `promoted user ${id} to admin`);
    return res.json({ success: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Admin: fetch audit logs
router.get('/audit', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200');
    return res.json({ logs: rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// SSE endpoint for admin to receive realtime events (demo only, in-memory)
router.get('/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  const onCreated = (payload) => {
    res.write(`event: subscription_created\ndata: ${JSON.stringify(payload)}\n\n`);
  };
  const onDeleted = (payload) => {
    res.write(`event: subscription_deleted\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  bus.on('subscription:created', onCreated);
  bus.on('subscription:deleted', onDeleted);

  // send initial ping
  res.write(`data: ${JSON.stringify({ msg: 'connected' })}\n\n`);

  req.on('close', () => {
    bus.off('subscription:created', onCreated);
    bus.off('subscription:deleted', onDeleted);
  });
});

module.exports = router;
